import numpy as np
 
tokens = (
    '昨天|，|小明|把|妈妈|买|的|那|本|蓝色|封面|的|故事|书|借给|了|'
    '住在|上海|的|妹妹|，|因为|她|下周|要|给|孩子|讲|这个|故事|。'
).split('|')
vocab = list(dict.fromkeys(tokens)) + ['<起>']
token_id = {t: i for i, t in enumerate(vocab)}
source_ids = np.array([token_id[t] for t in tokens])
prefix = ['<起>', '书', '借给', '了']
prefix_ids = np.array([token_id[t] for t in prefix])
rng = np.random.default_rng(7)
d, heads, dk, width = 4, 2, 2, 8
E = 0.3 * rng.standard_normal((len(vocab), d))
P_source = 0.1 * rng.standard_normal((len(tokens), d))
P_target = 0.1 * rng.standard_normal((len(prefix), d))
 
 
def matrix(rows, cols):
    return 0.3 * rng.standard_normal((rows, cols))
 
 
def mha_parameters():
    return {'heads': [{s: matrix(d, dk) for s in ('Q', 'K', 'V')}
                      for _ in range(heads)], 'O': matrix(heads * dk, d)}
 
 
def layer_parameters(decoder=False):
    p = {'self': mha_parameters(), 'W1': matrix(d, width),
         'b1': np.zeros(width), 'W2': matrix(width, d), 'b2': np.zeros(d),
         'norms': [(np.ones(d), np.zeros(d)) for _ in range(3 if decoder else 2)]}
    if decoder:
        p['cross'] = mha_parameters()
    return p
 
 
encoder = [layer_parameters() for _ in range(2)]
decoder = [layer_parameters(decoder=True) for _ in range(2)]
W_out, b_out = matrix(d, len(vocab)), np.zeros(len(vocab))
 
 
def softmax(scores):
    e = np.exp(scores - scores.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)
 
 
def ln(x, parameters):
    gamma, beta = parameters
    mean = x.mean(axis=-1, keepdims=True)
    variance = ((x - mean) ** 2).mean(axis=-1, keepdims=True)
    return gamma * (x - mean) / np.sqrt(variance + 1e-5) + beta
 
 
def attention(q, k, v, causal=False):
    scores = q @ k.T / np.sqrt(k.shape[1])
    if causal:
        forbidden = np.triu(np.ones(scores.shape, dtype=bool), k=1)
        scores = np.where(forbidden, -np.inf, scores)
    a = softmax(scores)
    return a @ v, a
 
 
def mha(query_x, memory_x, parameters, causal=False):
    results, weights = [], []
    for p in parameters['heads']:
        z, a = attention(query_x @ p['Q'], memory_x @ p['K'],
                         memory_x @ p['V'], causal)
        results.append(z)
        weights.append(a)
    return np.concatenate(results, axis=1) @ parameters['O'], weights
 
 
def ffn(x, p):
    return np.maximum(0, x @ p['W1'] + p['b1']) @ p['W2'] + p['b2']
 
 
def run(input_ids, answer_ids):
    x = E[input_ids] + P_source[:len(input_ids)]
    encoder_layers, encoder_weights = [], []
    for p in encoder:
        z, a = mha(x, x, p['self'])
        h = ln(x + z, p['norms'][0])
        x = ln(h + ffn(h, p), p['norms'][1])
        encoder_layers.append(x.copy())
        encoder_weights.append(a)
    memory = x
    y = E[answer_ids] + P_target[:len(answer_ids)]
    decoder_layers, self_weights, cross_weights = [], [], []
    for p in decoder:
        z, a_self = mha(y, y, p['self'], causal=True)
        h = ln(y + z, p['norms'][0])
        c, a_cross = mha(h, memory, p['cross'])
        u = ln(h + c, p['norms'][1])
        y = ln(u + ffn(u, p), p['norms'][2])
        decoder_layers.append(y.copy())
        self_weights.append(a_self)
        cross_weights.append(a_cross)
    logits = y @ W_out + b_out
    return {'memory': memory, 'output': y, 'logits': logits,
            'probabilities': softmax(logits), 'encoder_layers': encoder_layers,
            'decoder_layers': decoder_layers, 'encoder_weights': encoder_weights,
            'self_weights': self_weights, 'cross_weights': cross_weights}
 
 
# 第一册独立试读版。扩展回答位置，能再接四个词。
P_target = np.vstack([P_target, 0.1*np.random.default_rng(17).standard_normal((4,d))])
swap = source_ids.copy()
swap[[2,19]] = swap[[19,2]]
original = W_out.copy()
j = token_id['妹妹']
# 让四道题使用同一张输出表。这里只校准三列，其他列保持原样。
A = []
for ids, name in [(source_ids, '妹妹'), (swap, '小明')]:
    for sequence in [prefix_ids, np.append(prefix_ids,token_id[name])]:
        A.append(np.r_[run(ids,sequence)['output'][-1],1.])
target = np.array([[2,0,0],[0,0,2],[0,2,0],[0,0,2]])
fit = np.linalg.lstsq(A, target, rcond=None)[0]
cols = [token_id[w] for w in ('妹妹','小明','。')]
def set_mode(mode, weight=-.4):
    W_out[:]=original
    b_out[:]=0
    if mode=='edit':
        W_out[3,j]=weight
    if mode=='fit':
        W_out[:,cols]=fit[:4]
        b_out[cols]=fit[4]
# 改下面这几行，做自己的实验。raw 原表，edit 改一个数，fit 校准三列。
mode = 'raw'
weight = -0.4
case = 'A'       # A 原句，B 对调，C 删去“蓝色”
chosen = []      # 试试 ['妹妹'] 或 ['买']，强制接这个词
temperature = 1.0

set_mode(mode,weight)
ids={'A':source_ids,'B':swap,'C':np.delete(source_ids, tokens.index('蓝色'))}[case]
sequence = np.array(prefix_ids.tolist()+[token_id[w] for w in chosen])
for step in range(4-len(chosen)):
    if vocab[sequence[-1]]=='。':
        break
    result=run(ids,sequence)
    scores=result['logits'][-1]
    # 和教材一样，28项一起算概率，贪心选词时排除起始符。
    probs=softmax(scores/temperature)
    best=int(scores[:-1].argmax())
    print('回答末行',np.round(result['output'][-1],6))
    print('候选词、原始分、28项概率')
    for i in np.argsort(-scores):
        print(vocab[i],round(float(scores[i]),5),f'{probs[i]:.4%}')
    sequence=np.append(sequence,best)
    print('选完再接回去', ' '.join(vocab[i] for i in sequence[1:]))
