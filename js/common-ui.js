// 通用 UI 组件：站进度条、先猜后验、阅读位置自动记录。

// 渲染顶部站进度条，并和实际点亮状态同步。
function renderStationProgress(container, chapterId, totalStations) {
    container.classList.add('station-progress');
    function paint() {
        container.innerHTML = '';
        for (let i = 0; i < totalStations; i++) {
            const passed = (typeof isPassed === 'function') &&
                (isPassed(chapterId, 'guess-' + i) || isPassed(chapterId, String(i)));
            const read = isLit(chapterId, i);
            const dot = document.createElement('button');
            dot.className = 'station-dot' + (read ? ' lit' : '') + (passed ? ' passed' : '');
            dot.dataset.station = i;
            dot.title = passed ? `第 ${i + 1} 站：已做对` : (read ? `第 ${i + 1} 站：已读过` : `第 ${i + 1} 站`);
            if (passed) dot.style.background = '#059669';
            dot.setAttribute('aria-label', `跳到第 ${i + 1} 站，共 ${totalStations} 站` + (passed ? '，已做对' : ''));
            dot.addEventListener('click', () => {
                const target = document.getElementById(`station-${i}`);
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            container.appendChild(dot);
        }
    }
    paint();
    // 暴露刷新方法，点亮后调用
    container.refresh = paint;
    return container;
}

// 先猜后验组件。
// opts: { question, options:[字符串...], correctIndex, explanation, chapterId, stationIndex }
function makeGuess(container, opts) {
    const { question, options, correctIndex, explanation, chapterId, stationIndex } = opts;
    container.classList.add('guess-box');
    container.innerHTML = `
        <p class="guess-question">先猜一下：${question}</p>
        <div class="guess-options"></div>
        <div class="guess-result" style="display:none;"></div>
    `;
    const optionsEl = container.querySelector('.guess-options');
    const resultEl = container.querySelector('.guess-result');

    options.forEach((text, i) => {
        const btn = document.createElement('button');
        btn.className = 'guess-option';
        btn.textContent = text;
        btn.addEventListener('click', () => reveal(i));
        optionsEl.appendChild(btn);
    });

    function resetGuess() {
        resultEl.style.display = 'none';
        resultEl.innerHTML = '';
        optionsEl.querySelectorAll('.guess-option').forEach((b) => {
            b.disabled = false;
            b.classList.remove('correct', 'wrong');
        });
    }

    function reveal(chosen) {
        const buttons = optionsEl.querySelectorAll('.guess-option');
        buttons.forEach((b, i) => {
            b.disabled = true;
            if (i === correctIndex) b.classList.add('correct');
            if (i === chosen && chosen !== correctIndex) b.classList.add('wrong');
        });

        const correct = chosen === correctIndex;
        resultEl.style.display = 'block';
        resultEl.innerHTML = correct
            ? `<p class="guess-ok">猜对了。${explanation}</p>`
            : `<p class="guess-no">没猜对。正确答案是“${options[correctIndex]}”。${explanation}</p>
               <div class="guess-actions">
                 <button class="run-btn btn-secondary guess-retry">再试一次</button>
                 <button class="run-btn guess-confirm">我懂了，点亮这一站</button>
               </div>`;

        if (correct) {
            // 一次猜对：既读过，也算做对。
            if (typeof markPassed === 'function') markPassed(chapterId, 'guess-' + stationIndex);
            else lightUp(chapterId, stationIndex);
            refreshProgress(chapterId);
        } else {
            resultEl.querySelector('.guess-retry').addEventListener('click', resetGuess);
            resultEl.querySelector('.guess-confirm').addEventListener('click', () => {
                // 猜错后看懂了：只记读过，不记做对（重新猜对才写 passed）。
                markRead(chapterId, stationIndex);
                refreshProgress(chapterId);
                resultEl.querySelector('.guess-confirm').disabled = true;
                const retryBtn = resultEl.querySelector('.guess-retry');
                if (retryBtn) retryBtn.disabled = true;
            });
        }
    }
}

// 点亮后同步顶部进度条（页面里进度条容器约定 id="stationProgress"）
function refreshProgress(chapterId) {
    const bar = document.getElementById('stationProgress');
    if (bar && typeof bar.refresh === 'function') bar.refresh();
}

// 监听各站进入视口，自动记录当前阅读位置。
function observeStations(chapterId) {
    const stations = document.querySelectorAll('.station');
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
        const visible = entries
            .filter(e => e.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length) {
            const idx = Number(visible[0].target.dataset.stationIndex);
            setLastStation(chapterId, idx);
        }
        // 站点真正滚到屏幕里（约一半）才算读过；离屏初始化的交互不会提前点亮。
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const ratio = entry.intersectionRatio || 0;
            const height = entry.target.getBoundingClientRect ? entry.target.getBoundingClientRect().height : 0;
            // 普通站露出一半；超长站（一屏装不下）只要真实露出约 240px 也算读到。
            if (ratio >= 0.5 || ratio * height >= 240) {
                const idx = Number(entry.target.dataset.stationIndex);
                if (!isLit(chapterId, idx)) markRead(chapterId, idx);
            }
        });
    }, { root: null, threshold: [0.25, 0.5, 0.75] });
    stations.forEach(s => observer.observe(s));
}

// 区分“初始化渲染”和“读者真的动手”。页面刚加载时播放器 go(0)、首次 render 也会走
// markStationDone，但那只是把画面画出来，不算操作。这里记下真实输入经过的实验站：
// 沿事件路径，把所有带 data-chapter/data-station 的容器键都收进集合。
// 滚动到可见由上面的 IntersectionObserver 单独 markRead，不受这道闸影响。
const touchedStationKeys = new Set();
function rememberTouchedStations(event) {
    let node = event.target;
    while (node && node.nodeType === 1) {
        if (node.dataset && node.dataset.chapter != null && node.dataset.station != null) {
            touchedStationKeys.add(String(node.dataset.chapter) + '|' + String(node.dataset.station));
        }
        node = node.parentNode;
    }
}
if (typeof document !== 'undefined') {
    ['pointerdown', 'keydown', 'change', 'input'].forEach((name) => {
        document.addEventListener(name, rememberTouchedStations, true);
    });
}

// 手动标记某站读过（用于演示型交互被操作后），并同步进度条。
// 没有真实输入落在这一站时（多为初始化渲染）忽略，避免离屏节点自动点亮。
function markStationDone(chapterId, stationIndex) {
    if (!touchedStationKeys.has(String(chapterId) + '|' + String(stationIndex))) return;
    markRead(chapterId, stationIndex);
    refreshProgress(chapterId);
}

// 标记某站/某个考核项做对（判题、目标达成），并同步进度条。
function markStationPassed(chapterId, key, stationIndex) {
    if (typeof markPassed === 'function') {
        markPassed(chapterId, key == null ? stationIndex : key);
    } else {
        lightUp(chapterId, stationIndex);
    }
    refreshProgress(chapterId);
}

// 软点亮（骨架阶段用）：放一个“标记这站已读”按钮，读完手动点亮，不锁路。
function makeSoftMark(container, chapterId, stationIndex) {
    container.classList.add('soft-mark');
    function paintDone() {
        container.innerHTML = '<span class="soft-done">这一站已读</span>';
    }
    if (isLit(chapterId, stationIndex)) {
        paintDone();
        return;
    }
    container.innerHTML = '<button class="run-btn btn-secondary soft-btn">标记这站已读</button>';
    container.querySelector('.soft-btn').addEventListener('click', () => {
        lightUp(chapterId, stationIndex);
        refreshProgress(chapterId);
        paintDone();
    });
}

// 通用标签切换：容器内 .tbl-tab[data-i] 与 .tbl-panel[data-i] 按序号配对，点标签切面板。
function bindTabSwitch(container) {
    const tabs = container.querySelectorAll('.tbl-tab');
    const panels = container.querySelectorAll('.tbl-panel');
    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            const i = tab.dataset.i;
            tabs.forEach((t) => t.classList.toggle('active', t === tab));
            panels.forEach((p) => p.classList.toggle('active', p.dataset.i === i));
        });
    });
}
