/*
 * 方案 C 毕业实验：纯前向计算核心（无 DOM 依赖，可在 node 测试中 require）。
 * 参数来自 window.PLANC_PARAMS（由 tools/build-planc-fixture.cjs 生成）。
 * 数学与 js/ch18-playground.js 的教学小模型一致：行向量、post-LN、dk=2。
 * 本文件不存任何“最终答案表”；λ 扫描、选词、生成、集合判断都在这里实时算。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../tools/fixtures/planc-params.json'));
  } else {
    root.PlancCore = factory(root.PLANC_PARAMS);
  }
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  if (!P) throw new Error('缺少 PLANC_PARAMS（先运行 node tools/build-planc-fixture.cjs）');
  const M = P.model;
  const C = P.constants;
  const VOCAB = M.vocab;
  const N_SRC = M.sourceIds.length;
  const ID_START = 27;
  const ID_PERIOD = 26;
  const ID_SISTER = 17;
  const ID_XIAOMING = 2;

  const sum = a => a.reduce((x, y) => x + y, 0);
  const dot = (a, b) => sum(a.map((x, i) => x * b[i]));
  const plus = (a, b) => a.map((x, i) => x + b[i]);
  function mul(a, W) {
    // a: 1×r，W: r×c -> 1×c
    const c = W[0].length;
    const out = new Array(c).fill(0);
    for (let j = 0; j < c; j++) {
      let s = 0;
      for (let k = 0; k < a.length; k++) s += a[k] * W[k][j];
      out[j] = s;
    }
    return out;
  }
  function softmax(z) {
    const m = Math.max(...z.filter(v => Number.isFinite(v)));
    const ex = z.map(v => Number.isFinite(v) ? Math.exp(v - m) : 0);
    const s = sum(ex);
    return ex.map(v => v / s);
  }
  function layerNorm(x, gammaBeta) {
    const mu = sum(x) / x.length;
    const variance = sum(x.map(v => (v - mu) ** 2)) / x.length;
    const den = Math.sqrt(variance + 1e-5);
    const gamma = gammaBeta ? gammaBeta[0] : 1;
    const beta = gammaBeta ? gammaBeta[1] : 0;
    return x.map(v => gamma * (v - mu) / den + beta);
  }

  function attention(X, Y, mha, causal) {
    const headOutputs = mha.heads.map(h => {
      const K = Y.map(y => mul(y, h.K));
      const V = Y.map(y => mul(y, h.V));
      return X.map((x, i) => {
        const q = mul(x, h.Q);
        const scores = K.map((k, j) => {
          if (causal && j > i) return -Infinity;
          return dot(q, k) / Math.sqrt(h.K[0].length);
        });
        const a = softmax(scores);
        const dimV = V[0].length;
        const out = new Array(dimV).fill(0);
        for (let j = 0; j < V.length; j++)
          for (let k = 0; k < dimV; k++) out[k] += a[j] * V[j][k];
        return out;
      });
    });
    return X.map((x, i) => {
      const concat = headOutputs.map(h => h[i]).flat();
      const z = mul(concat, mha.O);
      // 本教学模型所有 LN 的 gamma=1、beta=0，与第18篇 JS 一致。
      return layerNorm(plus(x, z));
    });
  }

  function ffn(X, layer) {
    return X.map(x => {
      const h = mul(x, layer.W1).map(v => Math.max(0, v));
      const z = mul(h, layer.W2);
      return layerNorm(plus(x, z));
    });
  }

  function inputRows(ids, entry, lambda, rawPosition) {
    const WIn = P.inA.W;
    return ids.map((id, i) => {
      const e = M.E[id].slice();
      if (entry === 'C') return e;
      if (entry === 'B') {
        const p = M.PSource[i];
        return e.map((v, k) => v + lambda * p[k]);
      }
      // A 或 A0：位置尺度。归一化分母固定为源句长度 31（与 Python 一致）。
      const pScalar = rawPosition ? (i + 1) : (i + 1) / N_SRC;
      if (entry === 'A0') {
        return mul(e, WIn.slice(0, 4)); // E W_E^A
      }
      return mul(e.concat([pScalar]), WIn); // [E, p~] W_in^A
    });
  }

  function encode(ids, entry, opts) {
    opts = opts || {};
    let x = inputRows(ids, entry, opts.lambda == null ? 1 : opts.lambda, !!opts.rawPosition);
    for (const layer of M.enc) {
      x = ffn(attention(x, x, layer.self, false), layer);
    }
    return x;
  }

  function decode(memory, answerIds) {
    let y = answerIds.map((id, i) => plus(M.E[id], M.PTarget[i]));
    for (const layer of M.dec) {
      const h = attention(y, y, layer.self, true);
      const c = attention(h, memory, layer.cross, false);
      y = ffn(c, layer);
    }
    return y;
  }

  function outputLogits(y, fit) {
    const V = VOCAB.length;
    const W = M.WOut.map(row => row.slice());
    const b = new Array(V).fill(0);
    if (fit) {
      C.cols.forEach((col, j) => {
        for (let r = 0; r < 4; r++) W[r][col] = fit[r][j];
        b[col] = fit[4][j];
      });
    }
    const last = y[y.length - 1];
    const z = mul(last, W).map((v, i) => v + b[i]);
    return { z, y: last };
  }

  // 容差并列判定 + 确定性选词：并列组内取较小 token id（教学实现规则）。
  function greedyPick(z, tieEps) {
    const eps = tieEps == null ? C.tieEps : tieEps;
    let max = -Infinity;
    for (let i = 0; i < z.length; i++) if (i !== ID_START && z[i] > max) max = z[i];
    const tied = [];
    for (let i = 0; i < z.length; i++) {
      if (i === ID_START) continue;
      if (Math.abs(z[i] - max) <= eps) tied.push(i);
    }
    tied.sort((a, b) => a - b);
    return { best: tied[0], tied, max };
  }

  function firstStep(ids, opts) {
    opts = opts || {};
    const prefix = opts.prefix || C.prefix;
    const mem = encode(ids, opts.entry || 'B', opts);
    const y = decode(mem, prefix.slice());
    const out = outputLogits(y, opts.fit || null);
    const pick = greedyPick(out.z);
    return { y: out.y, z: out.z, best: pick.best, tied: pick.tied };
  }

  function generate(ids, opts) {
    opts = opts || {};
    const seq = (opts.prefix || C.prefix).slice();
    const steps = [];
    for (let n = 0; n < 4; n++) {
      const mem = encode(ids, opts.entry || 'B', opts);
      const y = decode(mem, seq);
      const { z } = outputLogits(y, opts.fit || null);
      const pick = greedyPick(z);
      steps.push({ id: pick.best, z: z.slice(), tied: pick.tied.slice() });
      seq.push(pick.best);
      if (pick.best === ID_PERIOD) break;
    }
    return { seq, steps };
  }

  function vectorNorm(a) {
    return Math.sqrt(sum(a.map(v => v * v)));
  }
  function vectorDiff(a, b) {
    return a.map((v, i) => v - b[i]);
  }
  function maxAbsDiff(a, b) {
    let m = 0;
    for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
    return m;
  }

  function swapPositions(ids, positions) {
    const out = ids.slice();
    const [i, j] = positions || C.swapPositions;
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
    return out;
  }

  function countToken(ids, tokenId) {
    const t = tokenId == null ? ID_SISTER : tokenId;
    return ids.reduce((n, x) => n + (x === t ? 1 : 0), 0);
  }

  // 集合任务：C 表示 + 单独二分类头（wBin 最后一维是 bias）。
  function presenceScore(ids) {
    const mem = encode(ids, 'C', {});
    const y = decode(mem, P.presence.prefix.slice());
    const w = P.presence.wBin;
    const score = dot(y[y.length - 1], w.slice(0, 4)) + w[4];
    return { score, label: score > 0 ? 1 : -1, y: y[y.length - 1] };
  }

  function entryRowNorms(entry, rawPosition) {
    const rows = inputRows(M.sourceIds, entry, 1, rawPosition);
    const norms = rows.map(r => Math.sqrt(sum(r.map(v => v * v))));
    return { mean: sum(norms) / norms.length, max: Math.max(...norms) };
  }

  return {
    P,
    vocab: VOCAB,
    ids: { START: ID_START, PERIOD: ID_PERIOD, SISTER: ID_SISTER, XIAOMING: ID_XIAOMING },
    encode, decode, firstStep, generate, presenceScore, countToken,
    swapPositions, greedyPick, outputLogits, inputRows, entryRowNorms,
    vectorNorm, vectorDiff, maxAbsDiff,
  };
});
