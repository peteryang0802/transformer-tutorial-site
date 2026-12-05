# === plan-c graduation compute ===
# 这段被 tools/build-planc-fixture.cjs 拼到第18篇同源 base 之后执行。
# 只做参数固化与校准诊断；浏览器拿到 fit/W_in/w_bin 后自己跑真实前向，
# 不在这里生成“每页最终答案表”。
import json as _json


def _pl_enc(x):
    for p in encoder:
        z, _ = mha(x, x, p['self'])
        h = ln(x + z, p['norms'][0])
        x = ln(h + ffn(h, p), p['norms'][1])
    return x


def _pl_dec(memory, ans_ids):
    y = E[ans_ids] + P_target[:len(ans_ids)]
    for p in decoder:
        z, _ = mha(y, y, p['self'], causal=True)
        h = ln(y + z, p['norms'][0])
        c, _ = mha(h, memory, p['cross'])
        u = ln(h + c, p['norms'][1])
        y = ln(u + ffn(u, p), p['norms'][2])
    return y


def _pl_first(entry, ids, ans_ids):
    mem = _pl_enc(entry(ids))
    return _pl_dec(mem, ans_ids)[-1]


def _pl_design(entry):
    # 行序（1-based）：1 原句+前缀；2 原句+前缀+妹妹；
    # 3 交换句+前缀；4 交换句+前缀+小明。第1、3行是同一个固定前缀末行。
    rows = []
    for ids, name in [(source_ids, '妹妹'), (swap, '小明')]:
        mem = _pl_enc(entry(ids))
        for seq in [prefix_ids, np.append(prefix_ids, token_id[name])]:
            rows.append(np.r_[_pl_dec(mem, seq)[-1], 1.0])
    return np.array(rows)


def _pl_calib(entry):
    D = _pl_design(entry)
    sol, _, rank, _ = np.linalg.lstsq(D, target, rcond=None)
    pred = D @ sol
    return {
        'fit': sol.tolist(),
        'rank': int(rank),
        'residualNorm': float(np.linalg.norm(pred - target)),
        'maxW': float(np.abs(sol[:4]).max()),
        'maxB': float(np.abs(sol[4]).max()),
        # 第1、3行（原句/交换句首步）对三列的拟合值，供测试与折叠核对。
        'prefixPred': pred[[0, 2], :].tolist(),
        'prefixRowDiff': float(np.abs(D[0, :4] - D[2, :4]).max()),
    }


_rngA = np.random.default_rng(11)
W_inA = 0.3 * _rngA.standard_normal((5, 4))
_N = len(source_ids)
_pnorm = (np.arange(1, _N + 1) / _N).reshape(-1, 1)
_praw = (np.arange(1, _N + 1)).reshape(-1, 1)


def entry_A(ids, raw_position=False):
    p = _praw if raw_position else _pnorm
    return np.concatenate([E[ids], p[:len(ids)]], axis=1) @ W_inA


def entry_A0(ids):
    # 只保留内容投影 E W_E^A，拿掉位置项 p~ w_p^A。
    return E[ids] @ W_inA[:4, :]


def entry_B(lam):
    return lambda ids: E[ids] + lam * P_source[:len(ids)]


def entry_C(ids):
    return E[ids]


# 集合级任务：四个极简句，词 id 均在词表内。
_presence_ids = [
    [2, 3, 12, 13, 14, 17],  # 小明把书借给了妹妹（有）
    [17, 3, 12, 13, 14, 2],  # 妹妹把书借给了小明（有）
    [2, 3, 12, 13, 14, 4],   # 小明把书借给了妈妈（无）
    [4, 3, 12, 13, 14, 2],   # 妈妈把书借给了小明（无）
]
_pres_prefix = np.array([token_id['<起>']])
_pres_y = [_pl_first(entry_C, np.array(ids), _pres_prefix) for ids in _presence_ids]
D_bin = np.array([np.r_[y, 1.0] for y in _pres_y])
pres_labels = np.array([1.0, 1.0, -1.0, -1.0])
w_bin, _, rank_bin, _ = np.linalg.lstsq(D_bin, pres_labels, rcond=None)
pres_pred = D_bin @ w_bin

_scale_h_raw = np.concatenate([E[source_ids], _praw], axis=1) @ W_inA
_scale_h_norm = np.concatenate([E[source_ids], _pnorm], axis=1) @ W_inA

result = {
    'inA': {
        'W': W_inA.tolist(),
        'bias': None,
        'seed': 11,
        'normalized': True,
        'pFormula': '(i+1)/N, i=0..N-1',
    },
    'calib': {
        'A': _pl_calib(entry_A),
        'B': _pl_calib(entry_B(1.0)),
        'C': _pl_calib(entry_C),
        'A0': _pl_calib(entry_A0),
    },
    'presence': {
        'entry': 'C',
        'prefix': [token_id['<起>']],
        'sentenceIds': _presence_ids,
        'labels': pres_labels.tolist(),
        'wBin': w_bin.tolist(),
        'rank': int(rank_bin),
        'pred': pres_pred.tolist(),
        'youY': [_pres_y[0].tolist(), _pres_y[1].tolist()],
        'wuY': [_pres_y[2].tolist(), _pres_y[3].tolist()],
    },
    'scale': {
        'rawMean': float(np.linalg.norm(_scale_h_raw, axis=1).mean()),
        'rawMax': float(np.linalg.norm(_scale_h_raw, axis=1).max()),
        'normMean': float(np.linalg.norm(_scale_h_norm, axis=1).mean()),
        'normMax': float(np.linalg.norm(_scale_h_norm, axis=1).max()),
    },
}

if __name__ == '__main__':
    print('PLANC_FIXTURE_JSON=' + _json.dumps(result, ensure_ascii=False))
