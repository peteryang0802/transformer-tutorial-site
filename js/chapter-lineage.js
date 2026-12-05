/* 第一册各章“数字来历”卡。只做来源说明，不参与计算。 */
(function () {
  'use strict';

  var match = location.pathname.match(/chapter-(\d+)\.html/);
  if (!match) return;
  var chapter = Number(match[1]);
  if (chapter < 4 || chapter > 18) return;

  var notes = {
    4: '沿用第2篇的词例和第3篇相加后的句子表 X。这里不拆内容格和位置格，所有格都参与平均；第一组邻居的第二格恰好为 0，所以结果看起来像被单独保留。[2,0]、[4,0] 和平均 [3,0] 是本篇手算值。',
    5: '沿用同一句和第4篇的远距离问题。混合比例 w 是研究台里的控制变量，用来比较两种方案，不是从真实语料训练出来的参数。',
    6: '这是一组独立的二维教学向量：Q=[1,0]、妹妹=[4,0]、封面=[0,4]。它用第3篇的乘法思路讲清点积，不要求和第2、3篇的每个数连续。',
    7: '承接第6篇的 4 和 0；e⁴≈54.6、权重约 98.2%/1.8% 都是手算近似。31 个位置来自当前例句的 Token 数。',
    8: '三道题使用单独简化的 Q/K 向量：[1,0]、[0,1]、[-1,-1]。[a,b]→[b,-a] 是按眼前题目反推出的教学规则，不是训练得到的真实 Key 矩阵。',
    9: 'Q、K、V 数据流使用独立演示数。0.8/0.2 的权重和两组 V 变化，是为了验证线性加权求和中的抵消条件。',
    10: 'W_K 的四个系数在 [-1,0,1] 整数网格里搜索，共 81 个候选。“唯一解”只限于这组题目、二维输入和指定搜索范围，不是所有实数矩阵中的唯一答案。',
    11: '2、8、128 格和 -1/0/1 随机取值都是课堂统计实验；初始百分比来自固定种子的两万次模拟，也可以在页面里另跑随机组。128 是实验维度，不是在声明完整模型的真实维度。',
    12: '两个注意力头的原始分、偏置和 V 坐标都是控制变量教学值，用来固定“只改一个条件”的对照。W_O 负责把双头输出拼回四维。',
    13: 'X、Z、Y 是流程符号，不承接某一组具体向量。这里的加法和第4、9篇出现过的相加是同一类线性操作；残差连接把它固定成直通结构。',
    14: 'a、b 是 0/1 条件，不是词向量。ab、a+b-ab 和 ReLU(a+b-1) 都只在这张简化真值表上讨论；FFN 的完整维度在后面的模型里另行给出。',
    15: 'A=[0,0,2,2]，B=[10,10,14,14]，即 B=2A+10。A、C 的均值和标准差相同；B 的均值是 12、总体标准差是 2。',
    16: '三个候选、未来原始分 100、用 0 代替 -∞，都是为了让掩码差异一眼可见。正确因果掩码在 softmax 前把未来格设为 -∞。',
    17: '二维 Q/K/V 和四维回答行来自固定种子的 Python 参考计算，页面数据预生成在 ch17-data.js。它用来演示交叉注意力，不代表真实翻译模型的规模。',
    18: '完整教学台使用 28 个词表项、31 个原句 Token、两层编码器和解码器。校准模式只反解妹妹、小明、句号三列输出系数；这些大系数是少量题目的最小二乘结果，不是大模型训练参数。'
  };

  var host = document.querySelector('.chapter-guide') ||
             document.querySelector('.recap') ||
             document.querySelector('.chapter-title');
  if (!host || !notes[chapter]) return;

  var details = document.createElement('details');
  details.className = 'collapse math-card chapter-lineage';
  details.innerHTML =
    '<summary><span class="math-tag">数字来历</span>本章的数从哪儿来？</summary>' +
    '<div class="collapse-content"><p>' + notes[chapter] + '</p>' +
    '<p class="tip-text">除明确写“沿用”的地方，各章常为了看清一个机制重设维度、词向量或系数。不同章节里的同形数组不要直接拼接；以每章标注的前提为准。</p></div>';

  host.parentNode.insertBefore(details, host.nextSibling);
})();
