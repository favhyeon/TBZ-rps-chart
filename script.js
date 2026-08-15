/* ==========================================
   TBZ 취향표
========================================== */

/* ------------------------------------------
   안전한 localStorage 래퍼.
   file://로 직접 열었거나, 브라우저 프라이빗 모드,
   또는 저장소 접근이 막힌 환경(샌드박스 iframe 등)에서는
   localStorage.getItem/setItem이 예외를 던질 수 있다.
   이 예외를 잡아주지 않으면 스크립트 실행이 그 지점에서
   멈춰버려서, 그 아래에 있는 모든 버튼 이벤트 리스너가
   아예 등록되지 않는다(=화면의 모든 버튼이 안 눌리는 상태).
   그래서 저장 기능만 조용히 실패하도록 감싸고, 나머지
   기능(버튼 클릭 등)은 항상 정상 동작하도록 한다.
------------------------------------------ */
const safeStorage = {
    get(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            console.warn("localStorage 읽기 실패:", e);
            return null;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            console.warn("localStorage 저장 실패:", e);
        }
    },
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (e) {
            console.warn("localStorage 삭제 실패:", e);
        }
    }
};

/* 표(행/열 헤더)에 표시할 멤버 이름 (THE BOYZ 12인 전원) */
const members = [
    "상연",
    "제이콥",
    "영훈",
    "현재",
    "주연",
    "케빈",
    "뉴",
    "큐",
    "주학년",
    "활",
    "선우",
    "에릭"
];

/* 멤버별 본인 이니셜 (닉네임, 행/열 숨기기 문구에 사용) */
const ownInitials = ["상", "콥", "빵", "밀", "쥬", "켑", "뉴", "큐", "학", "활", "선", "릭"];

/* 탈퇴 멤버의 members 배열 인덱스.
   기본 화면에서는 이 멤버들을 제외한 9명만 표시하고,
   하단 "포함" 체크박스로 한 명씩 다시 표시할 수 있다. */
const WITHDRAWN_INDEXES = [6, 8, 9]; // 뉴, 주학년, 활

/* 멤버별 기본 아바타 색상 (사진 로드 실패 시 대체용, 검정/빨강 테마) */
const memberColors = [
    "#1a1a1a",
    "#7a0d16",
    "#c81430",
    "#3d3d3d",
    "#e5002e",
    "#590000",
    "#0d0d0d",
    "#a8102b",
    "#4d4d4d",
    "#8a0000",
    "#ff2d4d",
    "#262626"
];

/* 멤버별 기본 프로필 사진 (members 배열과 순서 동일) */
const defaultPhotos = [
    "assets/m1.png",
    "assets/m2.png",
    "assets/m3.png",
    "assets/m4.png",
    "assets/m5.png",
    "assets/m6.png",
    "assets/m7.png",
    "assets/m8.png",
    "assets/m9.png",
    "assets/m10.png",
    "assets/m11.png",
    "assets/m12.png"
];

/*
 * 표에 표시할 커플명.
 * [행 멤버][열 멤버] 순서.
 * 대각선(본인조합)을 포함해 각 멤버 이니셜을 그대로 이어붙인 기본값이니,
 * 원하는 조합명으로 자유롭게 바꿔서 쓰시면 돼요.
 */
const pairNames = ownInitials.map(rowInitial =>
    ownInitials.map(colInitial => rowInitial + colInitial)
);

const options = [
    { name: "OTP",      color: "#f7cde0" },
    { name: "좋아함",   color: "#ffafaf" },
    { name: "호감",     color: "#fcee90" },
    { name: "관심있음", color: "#baebbb" },
    { name: "관심없음", color: "#ffffff" },
    { name: "별로",     color: "#bfeefd" },
    { name: "지뢰",     color: "#999999" }
];

/* 사용자가 직접 고른 커스텀 색상 (name -> hex).
   여기에 값이 있으면 기본 color 대신 이 색을 쓴다.
   options 배열의 기본값 자체는 절대 덮어쓰지 않는다. */
const CUSTOM_COLOR_KEY = "tbz-custom-colors";
let customColors = JSON.parse(safeStorage.get(CUSTOM_COLOR_KEY)) || {};

function getOptionColor(option) {
    return customColors[option.name] || option.color;
}

function setCustomColor(name, hex) {
    customColors[name] = hex;
    safeStorage.set(CUSTOM_COLOR_KEY, JSON.stringify(customColors));
}

function resetCustomColors() {
    customColors = {};
    safeStorage.remove(CUSTOM_COLOR_KEY);
}

const STORAGE_KEY = "tbz-dubfes-rps";
const LR_STORAGE_KEY = "tbz-lr-rps";
const LR_CELL_COUNT = 12;

/* 행/열 개별 숨기기 상태 (멤버 인덱스 기준, rows/cols 따로 관리)
   저장된 값이 아예 없는 첫 방문에는, 탈퇴 멤버(WITHDRAWN_INDEXES)를
   기본으로 숨긴 9명 표로 시작한다. */
const HIDDEN_KEY = "tbz-hidden-members";
const hiddenRaw = safeStorage.get(HIDDEN_KEY);
const hiddenSaved = hiddenRaw
    ? JSON.parse(hiddenRaw)
    : { rows: [...WITHDRAWN_INDEXES], cols: [...WITHDRAWN_INDEXES] };
let hiddenRows = new Set(hiddenSaved.rows);
let hiddenCols = new Set(hiddenSaved.cols);

function saveHiddenState() {
    safeStorage.set(HIDDEN_KEY, JSON.stringify({
        rows: [...hiddenRows],
        cols: [...hiddenCols]
    }));
}

/* 자공자수(본인조합, 대각선 칸) 표시 여부 - 체크박스로 켜고 끔
   기본값은 켜짐(기존 동작과 동일)이라, 꺼본 적 없는 사용자는 "0"이 저장돼 있지 않다. */
const SELF_PAIR_KEY = "tbz-include-selfpair";
let includeSelfPair = safeStorage.get(SELF_PAIR_KEY) !== "0";

/* 대각선(본인×본인) 칸을 표시할지 여부에 따라 실제로 화면/이미지에 그릴 텍스트를 반환한다.
   토글이 꺼져 있으면 "-"를 보여준다. */
function getDisplayPairName(rowIndex, colIndex) {
    if (rowIndex === colIndex && !includeSelfPair) {
        return "-";
    }
    return pairNames[rowIndex][colIndex];
}

const table = document.getElementById("chartTable");
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const optionGrid = document.getElementById("optionGrid");
const closeModal = document.getElementById("closeModal");

const saveBtn = document.getElementById("saveBtn");
const resetBtn = document.getElementById("resetBtn");
const guideListRps = document.getElementById("guideListRps");
const guideListLr = document.getElementById("guideListLr");
const legendRps = document.getElementById("legendRps");

const dateToggleWrap = document.getElementById("dateToggleWrap");
const dateToggle = document.getElementById("dateToggle");
const dateTextRps = document.getElementById("dateTextRps");
const dateTextLr = document.getElementById("dateTextLr");
const selfPairToggle = document.getElementById("selfPairToggle");
const includeNewToggle = document.getElementById("includeNewToggle");
const includeHwallToggle = document.getElementById("includeHwallToggle");
const includeHaknyeonToggle = document.getElementById("includeHaknyeonToggle");

const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");

const saveModal = document.getElementById("saveModal");
const previewImage = document.getElementById("previewImage");
const closeSaveModal = document.getElementById("closeSaveModal");

const tabRps = document.getElementById("tabRps");
const tabLr = document.getElementById("tabLr");
const captureAreaRps = document.getElementById("captureArea");
const captureAreaLr = document.getElementById("captureAreaLr");
const lrGrid = document.getElementById("lrGrid");
const photoInput = document.getElementById("photoInput");
const scaleWrap = document.getElementById("scaleWrap");

/* CSS의 @media (max-width: 768px)과 동일한 기준.
   이 폭 이하에서는 JS로 축소하지 않고, 반응형 레이아웃을 그대로 사용한다. */
const MOBILE_BREAKPOINT = 768;
const DESKTOP_CAPTURE_WIDTH = 1600;

/* 표 한 칸의 가로 크기를 고정하는 기준값.
   CELL_WIDTH는 멤버 12인 전체가 표시될 때의 칸 크기(약 112px)와 동일하게 맞춰서,
   멤버 수가 줄어도(예: 기본 9인) 칸이 옆으로 늘어나지 않고
   표 전체 너비만 줄어들도록 한다. FIRST_COL_WIDTH는 CSS의
   th:first-child width(160px)와 반드시 같은 값으로 유지해야 한다. */
const CELL_WIDTH = 112;
const FIRST_COL_WIDTH = 160;
const TABLE_MAX_WIDTH = 1500;

/* .capture-area(흰 카드)의 좌우 padding 합계.
   CSS의 .capture-area { padding: 28px 50px 34px; }와 반드시 같은 값으로
   유지해야 한다. 12인 전체 표시 시 TABLE_MAX_WIDTH(1500)에 이 값을 더하면
   DESKTOP_CAPTURE_WIDTH(1600)와 정확히 일치하도록 설계되어 있다. */
const CAPTURE_SIDE_PADDING = DESKTOP_CAPTURE_WIDTH - TABLE_MAX_WIDTH;

let currentTarget = null; // { type: "cell", td } | { type: "row", index } | { type: "col", index }
let currentTab = "rps";

/* applyTableWidth/createTable에서 사용하는 값들이라, 이 값들을 실제로
   호출하는 아래쪽 createTable() 최초 실행 시점보다 반드시 먼저
   선언되어 있어야 한다(그렇지 않으면 TDZ로 인해
   "Cannot access 'lastColCount' before initialization" 같은 에러가 나면서
   이 시점 이후의 모든 스크립트 실행이 멈춘다). */
let lastColCount = 0;

/* 덥페스 취향표(rps) 탭에서, 현재 멤버 수에 맞춰 계산된 카드 너비.
   화면 표시(fitCaptureArea)와 이미지 저장(html2canvas windowWidth) 양쪽에서
   똑같이 참조해서 항상 "표 + 고정 여백"만큼만 카드가 그려지도록 한다. */
let rpsCaptureWidth = DESKTOP_CAPTURE_WIDTH;

let currentPhotoIndex = null;
let currentBlobUrl = null; // 저장 미리보기/다운로드에 쓰이는 Blob URL (재사용 전 해제)

const HISTORY_LIMIT = 50;
let historyStack = [];
let redoStack = [];

let saveData = JSON.parse(safeStorage.get(STORAGE_KEY)) || {};

let lrData = JSON.parse(safeStorage.get(LR_STORAGE_KEY)) || {
    texts: {},
    cells: {},
    photos: {}
};

const GUIDE_TEXT = {
    rps: [
        "셀을 선택하여 호감도를 표시해주세요.",
        "멤버 이름을 누르면 줄 전체선택/숨기기가 가능해요."
    ],
    lr: [
        "L-R 사이 원하는 부분의 칸을 선택하고, 아래 칸에 자유롭게 적어보세요.",
        "각 멤버의 프로필을 누르면 사진 변경이 가능해요."
    ]
};

function renderGuide(tab) {
    const target = tab === "rps" ? guideListRps : guideListLr;
    target.innerHTML = "";
    GUIDE_TEXT[tab].forEach(line => {
        const p = document.createElement("p");
        p.textContent = line;
        target.appendChild(p);
    });
}

/* 범례를 options 배열(+커스텀 색상) 기준으로 매번 새로 그린다.
   색이 바뀌어도 범례가 항상 실제 색과 일치하도록. */
function renderLegend() {
    if (!legendRps) return;
    legendRps.innerHTML = "";
    options.forEach(option => {
        const color = getOptionColor(option);
        const isNone = color.toLowerCase() === "#ffffff";
        const item = document.createElement("div");
        item.className = "legend-item";
        item.innerHTML = `
            <span class="color${isNone ? " dashed" : ""}" style="background:${color}"></span>${option.name}
        `;
        legendRps.appendChild(item);
    });
}

/* ==========================================
   날짜 표시 (제목 옆 260810 ver. 형식)
========================================== */

function getDateVerText() {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `${yy}${mm}${dd} ver.`;
}

function updateDateDisplay() {
    const text = dateToggle.checked ? getDateVerText() : "";
    dateTextRps.textContent = text;
    dateTextLr.textContent = text;
}

dateToggle.addEventListener("change", updateDateDisplay);

/* ==========================================
   자공자수 표시 토글
========================================== */

if (selfPairToggle) {
    selfPairToggle.checked = includeSelfPair;

    selfPairToggle.addEventListener("change", () => {
        includeSelfPair = selfPairToggle.checked;
        safeStorage.set(SELF_PAIR_KEY, includeSelfPair ? "1" : "0");
        createTable();
    });
}

/* ==========================================
   탈퇴 멤버 포함 체크박스 (뉴 / 활 / 주학년)
   각각 독립적으로 중복 체크 가능. 체크하면 해당 멤버의
   행/열이 함께 표에 다시 나타나고, 해제하면 다시 숨겨진다.
========================================== */

function setMemberIncluded(index, included) {
    if (included) {
        hiddenRows.delete(index);
        hiddenCols.delete(index);
    } else {
        hiddenRows.add(index);
        hiddenCols.add(index);
    }
    saveHiddenState();
    createTable();
    createLrGrid();
    fitCaptureArea();
}

const withdrawnToggleMap = [
    { el: includeNewToggle, index: 6 },      // 뉴
    { el: includeHwallToggle, index: 9 },    // 활
    { el: includeHaknyeonToggle, index: 8 }  // 주학년
];

withdrawnToggleMap.forEach(({ el, index }) => {
    if (!el) return;

    el.checked = !hiddenRows.has(index);

    el.addEventListener("change", () => {
        setMemberIncluded(index, el.checked);
    });
});

createTable();
createLrGrid();
updateNavButtons();
renderGuide(currentTab);
renderLegend();
updateDateDisplay();

/* ==========================================
   탭 전환
========================================== */

function switchTab(tab) {
    currentTab = tab;

    if (tab === "rps") {
        captureAreaRps.classList.remove("hidden");
        captureAreaLr.classList.add("hidden");
        tabRps.classList.add("active");
        tabLr.classList.remove("active");
    } else {
        captureAreaLr.classList.remove("hidden");
        captureAreaRps.classList.add("hidden");
        tabLr.classList.add("active");
        tabRps.classList.remove("active");
    }

    renderGuide(tab);
    fitCaptureArea();
}

tabRps.addEventListener("click", () => switchTab("rps"));
tabLr.addEventListener("click", () => switchTab("lr"));

/* ==========================================
   덥페스 취향표 - 표 생성
========================================== */

/* 표시 중인 열(멤버) 개수에 맞춰 표의 실제 너비를 계산해서 적용한다.
   칸 하나의 가로 크기(CELL_WIDTH)는 항상 고정하고, 표 전체 너비만
   늘리거나 줄여서 멤버 수가 적을 때 칸이 길쭉해지는 것을 막는다.
   이와 함께 표를 감싸는 흰 카드(.capture-area)의 너비도 "표 너비 + 고정
   좌우 여백"으로 다시 계산해서, 멤버 수가 줄어도 표 밖에 남는 빈 여백이
   늘어나지 않고 12인일 때와 동일한 비율로 카드가 표를 딱 감싸도록 한다.
   단, 모바일(화면 폭이 좁을 때)에서는 CSS 반응형 규칙(width:100%)이
   그대로 적용되도록 인라인 스타일을 비워둔다. */
function applyTableWidth(colCount) {
    lastColCount = colCount;

    /* rpsCaptureWidth는 이미지 저장 시(모바일이든 PC든 항상 PC 레이아웃
       기준으로 캡처) 참조해야 하는 값이라, 화면이 모바일 폭이라 실제
       DOM에는 적용하지 않는 경우에도 값 자체는 항상 최신으로 계산해 둔다. */
    const width = Math.min(TABLE_MAX_WIDTH, FIRST_COL_WIDTH + CELL_WIDTH * colCount);
    rpsCaptureWidth = width + CAPTURE_SIDE_PADDING;

    const screenWidth = Math.min(
        window.innerWidth,
        document.documentElement.clientWidth
    );

    if (screenWidth <= MOBILE_BREAKPOINT) {
        table.style.width = "";
        captureAreaRps.style.width = "";
        return;
    }

    table.style.width = `${width}px`;
    captureAreaRps.style.width = `${rpsCaptureWidth}px`;
}

function createTable() {
    table.innerHTML = "";

    const visibleColIndexes = members.map((_, i) => i).filter(i => !hiddenCols.has(i));
    const visibleRowIndexes = members.map((_, i) => i).filter(i => !hiddenRows.has(i));

    const head = document.createElement("tr");
    const empty = document.createElement("th");
    empty.className = "corner";
    head.appendChild(empty);

    visibleColIndexes.forEach(colIndex => {
        const th = document.createElement("th");
        th.textContent = members[colIndex];
        th.classList.add("clickable-header");

        th.addEventListener("click", () => {
            currentTarget = { type: "col", index: colIndex };
            openModal(members[colIndex]);
        });

        head.appendChild(th);
    });

    table.appendChild(head);

    visibleRowIndexes.forEach(rowIndex => {
        const tr = document.createElement("tr");

        const rowHead = document.createElement("th");
        rowHead.textContent = members[rowIndex];
        rowHead.classList.add("clickable-header");

        rowHead.addEventListener("click", () => {
            currentTarget = { type: "row", index: rowIndex };
            openModal(members[rowIndex]);
        });

        tr.appendChild(rowHead);

        visibleColIndexes.forEach(colIndex => {
            const td = document.createElement("td");
            td.dataset.key = `${rowIndex}-${colIndex}`;

            td.textContent = getDisplayPairName(rowIndex, colIndex);

            if (rowIndex === colIndex) {
                td.classList.add("diagonal");
            }

            if (saveData[td.dataset.key]) {
                td.style.backgroundColor = saveData[td.dataset.key];
            }

            td.addEventListener("click", () => {
                currentTarget = { type: "cell", td };
                openModal(getDisplayPairName(rowIndex, colIndex));
            });

            tr.appendChild(td);
        });

        table.appendChild(tr);
    });

    applyTableWidth(visibleColIndexes.length);
}

/* ==========================================
   덥페스 취향표 - 이전/이후 (실행 취소)
========================================== */

function pushHistory() {
    historyStack.push(JSON.stringify(saveData));
    if (historyStack.length > HISTORY_LIMIT) {
        historyStack.shift();
    }
    redoStack = [];
    updateNavButtons();
}

function updateNavButtons() {
    undoBtn.disabled = historyStack.length === 0;
    redoBtn.disabled = redoStack.length === 0;
}

undoBtn.addEventListener("click", () => {
    if (historyStack.length === 0) return;

    redoStack.push(JSON.stringify(saveData));
    saveData = JSON.parse(historyStack.pop());

    safeStorage.set(STORAGE_KEY, JSON.stringify(saveData));
    createTable();
    updateNavButtons();
});

redoBtn.addEventListener("click", () => {
    if (redoStack.length === 0) return;

    historyStack.push(JSON.stringify(saveData));
    saveData = JSON.parse(redoStack.pop());

    safeStorage.set(STORAGE_KEY, JSON.stringify(saveData));
    createTable();
    updateNavButtons();
});

/* ==========================================
   색상 선택 모달
========================================== */

function openModal(titleText) {
    modalTitle.textContent = titleText;
    optionGrid.innerHTML = "";

    options.forEach(option => {
        const color = getOptionColor(option);
        const item = document.createElement("div");
        item.className = "option-card";

        const isNone = color.toLowerCase() === "#ffffff";

        item.innerHTML = `
            <span class="option-dot-wrap">
                <span class="option-dot${isNone ? " dashed" : ""}" style="background:${color}"></span>
                <label class="color-edit-btn" title="이 색상 직접 고르기">
                    &#9998;
                    <input type="color" class="color-edit-input" value="${color.length === 7 ? color : "#ffffff"}">
                </label>
            </span>
            <span class="option-label">${option.name}</span>
        `;

        // 카드(동그라미) 클릭 -> 이 색을 셀에 적용
        item.addEventListener("click", () => applySelection(getOptionColor(option)));

        // 연필 아이콘 클릭은 셀 적용과 별개로, 색상 피커만 열기
        const editBtn = item.querySelector(".color-edit-btn");
        const editInput = item.querySelector(".color-edit-input");
        editBtn.addEventListener("click", (e) => e.stopPropagation());
        editInput.addEventListener("click", (e) => e.stopPropagation());
        editInput.addEventListener("input", (e) => {
            const hex = e.target.value;
            item.querySelector(".option-dot").style.background = hex;
        });
        editInput.addEventListener("change", (e) => {
            setCustomColor(option.name, e.target.value);
            renderLegend();
        });

        optionGrid.appendChild(item);
    });

    const clearItem = document.createElement("div");
    clearItem.className = "option-card clear-card";
    clearItem.innerHTML = `
        <span class="option-dot">&#128465;</span>
        <span class="option-label">선택 지우기</span>
    `;
    clearItem.addEventListener("click", () => applySelection(null));
    optionGrid.appendChild(clearItem);

    modal.classList.remove("hidden");

    renderModalExtra(titleText);
}

/* 모달 하단(색상 기본값 되돌리기 + 행/열 숨기기 체크박스) 영역.
   모달을 열 때마다 currentTarget 기준으로 다시 그린다. */
function renderModalExtra(titleText) {
    let modalExtra = document.getElementById("modalExtra");
    if (!modalExtra) {
        modalExtra = document.createElement("div");
        modalExtra.id = "modalExtra";
        modalExtra.className = "modal-extra";
        optionGrid.insertAdjacentElement("afterend", modalExtra);
    }
    modalExtra.innerHTML = "";

    const resetLink = document.createElement("div");
    resetLink.className = "reset-colors-link";
    resetLink.textContent = "색상 기본값으로 되돌리기";
    resetLink.addEventListener("click", () => {
        resetCustomColors();
        renderLegend();
        openModal(titleText);
    });
    modalExtra.appendChild(resetLink);

    if (!currentTarget || (currentTarget.type !== "row" && currentTarget.type !== "col")) {
        return;
    }

    const isRow = currentTarget.type === "row";
    const index = currentTarget.index;
    const hiddenSet = isRow ? hiddenRows : hiddenCols;
    const suffix = isRow ? "왼" : "른";

    const hideLabel = document.createElement("label");
    hideLabel.className = "hide-toggle";

    const hideInput = document.createElement("input");
    hideInput.type = "checkbox";
    hideInput.checked = hiddenSet.has(index);

    hideInput.addEventListener("change", () => {
        if (hideInput.checked) {
            hiddenSet.add(index);
        } else {
            hiddenSet.delete(index);
        }
        saveHiddenState();
        createTable();
        fitCaptureArea();
        modal.classList.add("hidden");
    });

    hideLabel.appendChild(hideInput);
    hideLabel.appendChild(document.createTextNode(`${ownInitials[index]}${suffix} 없애기`));

    modalExtra.appendChild(hideLabel);
}

function setCellColor(td, key, color) {
    if (color) {
        if (td) td.style.backgroundColor = color;
        saveData[key] = color;
    } else {
        if (td) td.style.backgroundColor = "#ffffff";
        delete saveData[key];
    }
}

function applySelection(color) {
    if (!currentTarget) return;

    pushHistory();

    if (currentTarget.type === "cell") {
        setCellColor(currentTarget.td, currentTarget.td.dataset.key, color);
    } else if (currentTarget.type === "row") {
        const rowIndex = currentTarget.index;
        members.forEach((_, colIndex) => {
            const key = `${rowIndex}-${colIndex}`;
            const td = table.querySelector(`td[data-key="${key}"]`);
            setCellColor(td, key, color);
        });
    } else if (currentTarget.type === "col") {
        const colIndex = currentTarget.index;
        members.forEach((_, rowIndex) => {
            const key = `${rowIndex}-${colIndex}`;
            const td = table.querySelector(`td[data-key="${key}"]`);
            setCellColor(td, key, color);
        });
    }

    safeStorage.set(STORAGE_KEY, JSON.stringify(saveData));
    modal.classList.add("hidden");
}

closeModal.addEventListener("click", () => {
    modal.classList.add("hidden");
});

window.addEventListener("click", (e) => {
    if (e.target === modal) {
        modal.classList.add("hidden");
    }

    if (e.target === saveModal) {
        saveModal.classList.add("hidden");
    }
});

/* ==========================================
   공수 취향표 - 기본 아바타 생성 (SVG)
========================================== */

function defaultAvatar(name, color) {
    const initial = name.charAt(0);
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">
            <rect width="160" height="160" fill="${color}" />
            <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle"
                font-family="Pretendard, Noto Sans KR, sans-serif"
                font-size="64" font-weight="800" fill="#ffffff">${initial}</text>
        </svg>
    `;
    return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
}

/* ==========================================
   공수 취향표 - 그리드 생성
========================================== */

/* 현재 표시 대상인 멤버 인덱스 목록.
   탈퇴 멤버 포함 체크박스(및 행 숨기기)에 따라 hiddenRows에서 제외된 멤버만 남긴다. */
function getVisibleMemberIndexes() {
    return members.map((_, i) => i).filter(i => !hiddenRows.has(i));
}

/* 멤버 수에 맞춰 3개 컬럼에 나눠 담을 인원 수를 계산한다.
   12명 -> 4-4-4, 11명 -> 4-4-3, 10명 -> 4-3-3, 9명 -> 3-3-3
   (앞쪽 컬럼부터 한 명씩 더 채우는 방식이라 어떤 인원 수에도 자연스럽게 대응된다) */
function getLrColumnCounts(total) {
    const columnTotal = 3;
    const base = Math.floor(total / columnTotal);
    const remainder = total % columnTotal;

    return Array.from({ length: columnTotal }, (_, i) => base + (i < remainder ? 1 : 0));
}

function buildLrRow(index) {
    const member = members[index];

    const row = document.createElement("div");
    row.className = "lr-row";

    /* 아바타 */
    const avatar = document.createElement("div");
    avatar.className = "lr-avatar";
    avatar.dataset.index = index;

    const img = document.createElement("img");
    img.src = lrData.photos[index] || defaultPhotos[index];
    img.alt = member;
    img.onerror = () => {
        img.onerror = null;
        img.src = defaultAvatar(member, memberColors[index % memberColors.length]);
    };
    avatar.appendChild(img);

    const editHint = document.createElement("div");
    editHint.className = "avatar-edit";
    editHint.textContent = "사진 변경";
    avatar.appendChild(editHint);

    avatar.addEventListener("click", () => {
        currentPhotoIndex = index;
        photoInput.value = "";
        photoInput.click();
    });

    row.appendChild(avatar);

    /* 오른쪽 내용 (바 + 텍스트) */
    const content = document.createElement("div");
    content.className = "lr-content";

    const barWrap = document.createElement("div");
    barWrap.className = "lr-bar-wrap";

    const labelL = document.createElement("span");
    labelL.className = "lr-label-l";
    labelL.textContent = "L";

    const bar = document.createElement("div");
    bar.className = "lr-bar";
    bar.dataset.index = index;

    const filledCells = lrData.cells[index] || [];

    for (let c = 0; c < LR_CELL_COUNT; c++) {
        const cell = document.createElement("div");
        cell.className = "lr-cell";
        cell.dataset.cell = c;

        if (filledCells[c]) {
            cell.classList.add("filled");
        }

        cell.addEventListener("click", () => {
            toggleLrCell(index, c, cell);
        });

        bar.appendChild(cell);
    }

    const labelR = document.createElement("span");
    labelR.className = "lr-label-r";
    labelR.textContent = "R";

    barWrap.appendChild(labelL);
    barWrap.appendChild(bar);
    barWrap.appendChild(labelR);

    const textWrap = document.createElement("div");
    textWrap.className = "lr-text-wrap";

    const text = document.createElement("textarea");
    text.className = "lr-text";
    text.rows = 5;
    text.maxLength = 150;
    text.placeholder = "자유롭게 적어보세요";
    text.value = lrData.texts[index] || "";
    text.dataset.index = index;

    const charCount = document.createElement("span");
    charCount.className = "lr-char-count";
    charCount.textContent = `${text.value.length}/150`;

    text.addEventListener("input", () => {
        lrData.texts[index] = text.value;
        charCount.textContent = `${text.value.length}/150`;
        saveLrData();
        autoResizeTextarea(text);
    });

    textWrap.appendChild(text);
    textWrap.appendChild(charCount);

    content.appendChild(barWrap);
    content.appendChild(textWrap);

    row.appendChild(content);

    return row;
}

function createLrGrid() {
    lrGrid.innerHTML = "";

    const visibleIndexes = getVisibleMemberIndexes();
    const columnCounts = getLrColumnCounts(visibleIndexes.length);

    let cursor = 0;
    columnCounts.forEach(count => {
        const column = document.createElement("div");
        column.className = "lr-column";

        visibleIndexes.slice(cursor, cursor + count).forEach(index => {
            column.appendChild(buildLrRow(index));
        });
        cursor += count;

        lrGrid.appendChild(column);
    });

    /* 저장돼 있던 글이 여러 줄이어도 처음부터 잘리지 않도록,
       모든 칸을 한 번씩 실제 내용 높이에 맞춰준다. */
    lrGrid.querySelectorAll(".lr-text").forEach(autoResizeTextarea);
}

/* 칸에 적은 글이 늘어나면 잘리는 대신 칸 자체가 자연스럽게 늘어나도록.
   grid 행이 auto 높이라 아래 칸들과 겹치지 않고 밀려 내려간다. */
function autoResizeTextarea(el) {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
}

function toggleLrCell(memberIndex, cellIndex, cellEl) {
    if (!lrData.cells[memberIndex]) {
        lrData.cells[memberIndex] = [];
    }

    lrData.cells[memberIndex][cellIndex] = !lrData.cells[memberIndex][cellIndex];
    cellEl.classList.toggle("filled");

    saveLrData();
}

function saveLrData() {
    safeStorage.set(LR_STORAGE_KEY, JSON.stringify(lrData));
}

/* 사진 업로드 */
photoInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file || currentPhotoIndex === null) return;

    const reader = new FileReader();

    reader.onload = () => {
        lrData.photos[currentPhotoIndex] = reader.result;
        saveLrData();

        const avatarEl = lrGrid.querySelector(`.lr-avatar[data-index="${currentPhotoIndex}"] img`);
        if (avatarEl) {
            avatarEl.src = reader.result;
        }
    };

    reader.readAsDataURL(file);
});

/* ==========================================
   초기화
========================================== */

resetBtn.addEventListener("click", () => {
    if (!confirm("현재 화면의 모든 선택을 초기화할까요?")) return;

    if (currentTab === "rps") {
        safeStorage.remove(STORAGE_KEY);
        safeStorage.remove(HIDDEN_KEY);
        saveData = {};
        hiddenRows = new Set(WITHDRAWN_INDEXES);
        hiddenCols = new Set(WITHDRAWN_INDEXES);
        historyStack = [];
        redoStack = [];
        updateNavButtons();

        withdrawnToggleMap.forEach(({ el, index }) => {
            if (el) el.checked = !hiddenRows.has(index);
        });

        createTable();
        createLrGrid();
        fitCaptureArea();
    } else {
        safeStorage.remove(LR_STORAGE_KEY);
        lrData = { texts: {}, cells: {}, photos: {} };
        createLrGrid();
        fitCaptureArea();
    }
});

/* ==========================================
   이미지 저장
========================================== */

saveBtn.addEventListener("click", async () => {
    const buttonWrap = document.querySelector(".button-wrap");
    const tabWrap = document.querySelector(".tab-wrap");
    const area = currentTab === "rps" ? captureAreaRps : captureAreaLr;

    /* 저장 처리 중에는 다시 누르지 못하게 막고, 진행 중임을 알려준다.
       모바일에서는 캡처가 몇 초 걸릴 수 있는데, 버튼이 눌린 채로
       아무 반응이 없으면 "안 눌린다"고 오해하기 쉽기 때문. */
    saveBtn.disabled = true;
    const prevBtnHTML = saveBtn.innerHTML;
    saveBtn.innerHTML = `<span class="btn-icon">&#8681;</span>저장 중...`;

    buttonWrap.style.display = "none";
    tabWrap.style.display = "none";
    dateToggleWrap.style.display = "none";

    /* 안내 문구, 이전/이후 버튼은 이미지에는 나오지 않도록 캡처 중에만 숨김 */
    area.classList.add("capturing");

    /* 화면(특히 모바일)에 적용돼 있던 축소/반응형 스타일을 잠시 걷어내고,
       항상 PC 버전과 동일한 레이아웃으로 저장되도록 한다. */
    const prevTransform = area.style.transform;
    area.style.transform = "none";

    /* rps 탭은 현재 표시 중인 멤버 수에 맞춘 카드 너비(rpsCaptureWidth)를,
       lr 탭은 기존 고정 너비를 캡처 기준 너비로 사용한다.
       모바일 화면에서는 applyTableWidth가 area.style.width를 비워두므로,
       저장 시에는 여기서 명시적으로 다시 채워서 PC와 동일한 비율로
       캡처되도록 한다. */
    const prevWidth = area.style.width;
    const captureWidth = currentTab === "rps" ? rpsCaptureWidth : DESKTOP_CAPTURE_WIDTH;
    area.style.width = `${captureWidth}px`;

    /* 모바일 기기는 PC보다 메모리/성능이 부족해서 scale:4로 캡처하면
       캔버스가 수천만 픽셀 단위가 되어 브라우저 탭이 멈추거나
       캡처가 조용히 실패할 수 있다. 화면 폭이 좁을 때는 배율을 낮춘다. */
    const screenWidthForCapture = Math.min(
        window.innerWidth,
        document.documentElement.clientWidth
    );
    const captureScale = screenWidthForCapture <= MOBILE_BREAKPOINT ? 2 : 4;

    try {
        const canvas = await html2canvas(area, {
            backgroundColor: "#ffffff",
            scale: captureScale,
            useCORS: true,
            logging: false,
            windowWidth: captureWidth,
            windowHeight: Math.max(area.scrollHeight, 1600),
            /*

             * html2canvas는 textarea 안의 줄바꿈/자동 줄바꿈을 제대로
             * 그리지 못해서(한 줄로만 렌더링되며 잘려 보임), 캡처용으로
             * 복제된 문서 안에서만 textarea를 똑같이 생긴 div로 바꿔치기한다.
             * 실제 화면의 textarea(입력 가능 상태)는 건드리지 않는다.
             */
            onclone: (clonedDoc) => {
                clonedDoc.querySelectorAll(".lr-text").forEach((ta) => {
                    const div = clonedDoc.createElement("div");
                    div.className = "lr-text";
                    div.style.whiteSpace = "pre-wrap";
                    div.style.wordBreak = "break-word";
                    div.style.overflow = "hidden";
                    div.textContent = ta.value;
                    ta.replaceWith(div);
                });
            }
        });

        /*
         * data: URL 대신 Blob URL을 사용한다.
         * 표가 커지고 고화질(scale 4)로 캡처하면서 이미지 용량이 커졌는데,
         * 아이폰 사파리는 큰 data: URL을 <a download>로 다운로드할 때
         * "다운로드하시겠습니까?" 확인창까지만 뜨고 실제 저장은 안 되는
         * 경우가 있다. Blob URL은 이런 용량 제한 없이 정상적인
         * 다운로드(하단 진행 표시 → 다운로드 항목 저장)로 이어진다.
         */
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));

        if (!blob) {
            throw new Error("이미지 변환에 실패했습니다.");
        }

        if (currentBlobUrl) {
            URL.revokeObjectURL(currentBlobUrl);
        }
        currentBlobUrl = URL.createObjectURL(blob);

        previewImage.src = currentBlobUrl;
        saveModal.classList.remove("hidden");

        const fileLabel = currentTab === "rps" ? "덥페스_취향표" : "공수_취향표";

        const link = document.createElement("a");
        link.href = currentBlobUrl;
        link.download = `TBZ_${fileLabel}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (error) {
        console.error(error);
        alert("이미지 저장 중 문제가 발생했습니다.");
    } finally {
        area.classList.remove("capturing");
        area.style.transform = prevTransform;
        area.style.width = prevWidth;
        buttonWrap.style.display = "flex";
        tabWrap.style.display = "flex";
        dateToggleWrap.style.display = "flex";
        saveBtn.disabled = false;
        saveBtn.innerHTML = prevBtnHTML;
    }
});

closeSaveModal.addEventListener("click", () => {
    saveModal.classList.add("hidden");
});

/* ==========================================
   ESC
========================================== */

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        modal.classList.add("hidden");
        saveModal.classList.add("hidden");
    }
});

/* ==========================================
   모바일 자동 축소
========================================== */

function fitCaptureArea() {
    const area = currentTab === "rps" ? captureAreaRps : captureAreaLr;
    const wrap = scaleWrap;

    if (!area || !wrap) return;

    const screenWidth = Math.min(
        window.innerWidth,
        document.documentElement.clientWidth
    );

    if (screenWidth <= MOBILE_BREAKPOINT) {
        /* 모바일: 축소 대신 CSS 반응형 레이아웃을 그대로 사용하고,
           세로로 길어진 내용은 화면을 드래그해서 내려보는 방식으로 확인한다. */
        area.style.transform = "none";
        area.style.transformOrigin = "";
        wrap.style.width = "";
        wrap.style.height = "";
        applyTableWidth(lastColCount);
        return;
    }

    applyTableWidth(lastColCount);

    /* rps 탭은 멤버 수에 따라 카드 너비(rpsCaptureWidth)가 달라지므로
       그 값을 기준으로, lr 탭은 기존과 동일하게 고정폭을 기준으로 축소한다. */
    const referenceWidth = currentTab === "rps" ? rpsCaptureWidth : DESKTOP_CAPTURE_WIDTH;
    const scale = Math.min(1, screenWidth / referenceWidth);

    area.style.transformOrigin = "top left";
    area.style.transform = `scale(${scale})`;

    wrap.style.width = `${referenceWidth * scale}px`;
    wrap.style.height = `${area.scrollHeight * scale}px`;
}

fitCaptureArea();

window.addEventListener("load", fitCaptureArea);
window.addEventListener("resize", fitCaptureArea);

window.addEventListener("orientationchange", () => {
    setTimeout(fitCaptureArea, 200);
});
