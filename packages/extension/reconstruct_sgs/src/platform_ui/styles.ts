/**
 * 国风宣纸暖金风格全局响应式样式表（1080p / 2K / 4K 高分屏全适配，使用 vw / vh / clamp()）
 */
const STYLE_ID = "diy-platform-guofeng-style";

export function injectPlatformStyles(): void {
	const existing = document.getElementById(STYLE_ID);
	if (existing) {
		existing.remove();
	}
	const style = document.createElement("style");
	style.id = STYLE_ID;
	style.textContent = `
/* ========== 全局国风变量与字体 ========== */
:root {
	--diy-paper-light: #f6eedc;
	--diy-paper-mid: #ead8b8;
	--diy-paper-deep: #d8be92;
	--diy-wood-dark: #2f1f13;
	--diy-wood-mid: #4a311e;
	--diy-wood-border: #7a5533;
	--diy-gold-bright: #f2cf7e;
	--diy-gold-mid: #c99746;
	--diy-gold-dark: #8c5e20;
	--diy-ink: #2c1e12;
	--diy-ink-soft: #5c4530;
	--diy-seal: #9e2a22;
	--diy-font: "STKaiti", "KaiTi", "Songti SC", "Noto Serif SC", "Microsoft YaHei", serif;
}

/* 局内牌桌背景切换 */
html[data-diy-table-bg="xuanpaper"] #window,
html[data-diy-table-bg="xuanpaper"] #arena {
	background-image: radial-gradient(circle at 50% 35%, rgba(244, 232, 206, 0.22), rgba(45, 31, 18, 0.85)) !important;
}
html[data-diy-table-bg="wood"] #window {
	background-image: linear-gradient(160deg, #3c2718 0%, #24160c 100%) !important;
}
html[data-diy-table-bg="ink"] #window {
	background-image: radial-gradient(circle at 50% 25%, #3a3d3b 0%, #1c1e1d 100%) !important;
}

/* 局内启用平台 UI 时隐藏原版右上角/顶栏杂乱系统按钮；旧控件淡出期间禁止拦截快速连点 */
body.diy-platform-ingame #system,
body.diy-platform-ingame #window > .menubutton.round.highlight,
body.diy-platform-ingame #window > .menubutton.round:not(.diy-keep-btn) {
	display: none !important;
}
body.diy-platform-ingame #control .control.removing,
body.diy-platform-ingame #control .control.controlpressdownx {
	pointer-events: none !important;
}

/* 玩家操控角色（data-position="0"）移至右下角（对齐参考图），彻底避免与左下角鲜花/聊天按钮重叠，且抬高 z-index 防止被 #me 容器遮挡无法自指（火攻/铁索/自选技能） */
body.diy-platform-ingame #arena:not(.chess) > .player[data-position="0"] {
	left: auto !important;
	right: 12px !important;
	z-index: 8 !important;
}
body.diy-platform-ingame #arena:not(.chess) #me {
	pointer-events: none !important;
}
body.diy-platform-ingame #arena:not(.chess) #me #handcards1,
body.diy-platform-ingame #arena:not(.chess) #me .card {
	pointer-events: auto !important;
}
body.diy-platform-ingame #arena:not(.chess) #handcards1 {
	left: 88px !important;
	width: calc(100% - 255px) !important;
}

/* 判定区牌清晰外显在角色框上方（含花色、点数、牌名及羊祜【德政】原牌名），方便羊祜/周瑜等直观看牌与点击操作 */
body.diy-platform-ingame .player > .judges {
	left: -4px !important;
	right: -4px !important;
	top: auto !important;
	bottom: calc(100% + 4px) !important;
	width: auto !important;
	height: auto !important;
	display: flex !important;
	flex-wrap: wrap !important;
	align-items: center !important;
	gap: 4px !important;
	z-index: 12 !important;
	pointer-events: auto !important;
}
body.diy-platform-ingame .player[data-position="0"] > .judges {
	justify-content: flex-end !important;
	bottom: calc(100% + 6px) !important;
	right: 0 !important;
	left: auto !important;
	min-width: 170px !important;
}
body.diy-platform-ingame .player > .judges > .card {
	position: relative !important;
	left: auto !important;
	top: auto !important;
	transform: none !important;
	width: auto !important;
	min-width: 68px !important;
	max-width: 140px !important;
	height: 24px !important;
	padding: 0 7px !important;
	margin: 0 !important;
	border-radius: 5px !important;
	border: 1.5px solid rgba(226, 186, 102, 0.9) !important;
	background: linear-gradient(180deg, rgba(54, 34, 18, 0.94), rgba(28, 17, 9, 0.96)) !important;
	box-shadow: 0 2px 6px rgba(0, 0, 0, 0.58) !important;
	display: inline-flex !important;
	align-items: center !important;
	justify-content: center !important;
	overflow: visible !important;
	cursor: pointer !important;
	pointer-events: auto !important;
	transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease !important;
}
body.diy-platform-ingame .player > .judges > .card > .image,
body.diy-platform-ingame .player > .judges > .card > .background,
body.diy-platform-ingame .player > .judges > .card > .name,
body.diy-platform-ingame .player > .judges > .card > .info,
body.diy-platform-ingame .player > .judges > .card > .gaintag {
	display: none !important;
}
body.diy-platform-ingame .player > .judges > .card > .diy-judge-pill {
	position: static !important;
	display: inline-flex !important;
	align-items: center !important;
	gap: 3px !important;
	font-family: var(--diy-font) !important;
	font-size: 13px !important;
	font-weight: 800 !important;
	line-height: 1 !important;
	white-space: nowrap !important;
	color: #f8ebd0 !important;
	text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9) !important;
	pointer-events: none !important;
}
body.diy-platform-ingame .player > .judges > .card > .diy-judge-pill .diy-judge-suit-red {
	color: #ff6b6b !important;
}
body.diy-platform-ingame .player > .judges > .card > .diy-judge-pill .diy-judge-suit-black {
	color: #e8e0cf !important;
}
body.diy-platform-ingame .player > .judges > .card.selectable {
	border-color: #ffe285 !important;
	box-shadow: 0 0 10px rgba(255, 222, 118, 0.9), 0 2px 6px rgba(0, 0, 0, 0.6) !important;
	transform: translateY(-2px) !important;
}
body.diy-platform-ingame .player > .judges > .card.selected {
	border-color: #ff9f43 !important;
	background: linear-gradient(180deg, rgba(162, 54, 24, 0.96), rgba(98, 28, 12, 0.98)) !important;
	box-shadow: 0 0 12px rgba(255, 168, 68, 0.95) !important;
	transform: translateY(-4px) scale(1.06) !important;
}
.card > .diy-judge-pill {
	display: none !important;
}

/* 仅当牌面确实带有技能标记文本（非空 .gaintag）时才展示红底金字横幅，空 .gaintag 彻底隐藏避免普通牌出现红线 */
.card > .gaintag:empty {
	display: none !important;
}
.card > .gaintag:not(:empty) {
	left: 3px !important;
	right: 3px !important;
	bottom: 26px !important;
	padding: 2px 4px !important;
	text-align: center !important;
	font-family: var(--diy-font) !important;
	font-size: 13px !important;
	font-weight: 800 !important;
	letter-spacing: 2px !important;
	color: #fff6dc !important;
	background: linear-gradient(90deg, rgba(135, 26, 20, 0.9) 0%, rgba(188, 44, 32, 0.96) 50%, rgba(135, 26, 20, 0.9) 100%) !important;
	border-top: 1px solid rgba(242, 207, 126, 0.9) !important;
	border-bottom: 1px solid rgba(242, 207, 126, 0.9) !important;
	border-radius: 2px !important;
	text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92) !important;
	box-shadow: 0 2px 6px rgba(0, 0, 0, 0.48) !important;
	z-index: 6 !important;
	pointer-events: none !important;
}

/* ========== 全局覆盖无名杀 div { position: absolute; }（使用 :where 保持 (0,0,1) 优先级，不压制内部 .diy-* 类） ========== */
:where(
	#diy-platform-root,
	.diy-modal-backdrop,
	#diy-choose-overlay,
	#diy-mulligan-bar,
	#diy-ingame-menu-wrap,
	#diy-ingame-bottom-left,
	#diy-prop-panel,
	#diy-chat-box
) div {
	position: static;
	box-sizing: border-box;
}

:where(
	#diy-platform-root,
	.diy-modal-backdrop,
	#diy-choose-overlay,
	#diy-mulligan-bar,
	#diy-ingame-menu-wrap,
	#diy-ingame-bottom-left,
	#diy-prop-panel,
	#diy-chat-box
) * {
	box-sizing: border-box;
}

/* ========== 全屏覆盖层容器（挂载于 documentElement，1:1 锐利渲染，不受 body scale 影响） ========== */
#diy-platform-root {
	position: fixed;
	inset: 0;
	width: 100vw;
	height: 100vh;
	box-sizing: border-box;
	z-index: 99990;
	font-family: var(--diy-font);
	color: var(--diy-ink);
	background:
		radial-gradient(ellipse at 50% 20%, rgba(255, 248, 230, 0.92) 0%, rgba(235, 217, 182, 0.96) 55%, rgba(203, 178, 136, 0.98) 100%);
	display: flex;
	flex-direction: column;
	overflow: hidden;
	user-select: none;
}

#diy-platform-root::before {
	content: "";
	position: absolute;
	inset: 0;
	pointer-events: none;
	background:
		radial-gradient(circle at 12% 88%, rgba(128, 102, 68, 0.22) 0%, transparent 45%),
		radial-gradient(circle at 88% 82%, rgba(112, 86, 54, 0.24) 0%, transparent 48%),
		repeating-linear-gradient(0deg, rgba(120, 90, 50, 0.025) 0px, rgba(120, 90, 50, 0.025) 1px, transparent 1px, transparent 4px);
}

/* 顶部木质雕花栏（64px–72px） */
.diy-topbar {
	position: relative;
	z-index: 2;
	height: clamp(64px, 5.2vh, 72px);
	padding: 0 clamp(20px, 2vw, 36px);
	display: flex;
	align-items: center;
	justify-content: space-between;
	background: linear-gradient(180deg, #4b321e 0%, #332012 100%);
	border-bottom: 2px solid var(--diy-gold-mid);
	box-shadow: 0 4px 16px rgba(28, 16, 6, 0.45);
	color: var(--diy-paper-light);
	flex-shrink: 0;
}

.diy-topbar-left {
	display: flex;
	align-items: center;
	gap: 18px;
}

.diy-page-title {
	font-size: clamp(22px, 1.55vw, 26px);
	font-weight: 700;
	letter-spacing: 3px;
	color: var(--diy-gold-bright);
	text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
}

.diy-room-subtitle {
	font-size: clamp(14px, 0.95vw, 17px);
	color: #d9c5a0;
	letter-spacing: 1px;
	padding-left: 14px;
	border-left: 1px solid rgba(201, 151, 70, 0.4);
}

/* 国风古铜金按钮 */
.diy-btn {
	font-family: var(--diy-font);
	cursor: pointer;
	border-radius: 7px;
	border: 1.5px solid var(--diy-gold-mid);
	background: linear-gradient(180deg, #6b4728 0%, #442b16 100%);
	color: #fae8c3;
	padding: 10px 22px;
	font-size: clamp(15px, 1vw, 18px);
	font-weight: 600;
	letter-spacing: 1px;
	box-shadow: inset 0 1px 0 rgba(255, 232, 180, 0.3), 0 3px 8px rgba(0, 0, 0, 0.35);
	transition: transform 0.14s ease, filter 0.14s ease, box-shadow 0.14s ease;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
}

.diy-btn:hover {
	filter: brightness(1.12);
	transform: translateY(-1px);
	box-shadow: inset 0 1px 0 rgba(255, 232, 180, 0.45), 0 5px 12px rgba(0, 0, 0, 0.42);
}

.diy-btn:active {
	transform: translateY(0);
}

.diy-btn-gold {
	background: linear-gradient(180deg, #e3b863 0%, #b57f2d 100%);
	color: #2a1808;
	border-color: #f7dc9c;
	text-shadow: 0 1px 0 rgba(255, 240, 200, 0.5);
	font-weight: 700;
}

.diy-btn-danger {
	background: linear-gradient(180deg, #a63429 0%, #731e16 100%);
	border-color: #d97a6c;
	color: #fff0e8;
}

/* ========== 模块一：主大厅 4 卷轴大卡片（高分屏响应式） ========== */
.diy-lobby-body {
	position: relative;
	z-index: 1;
	flex: 1;
	min-height: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: clamp(16px, 2vh, 32px) clamp(24px, 3vw, 48px);
}

.diy-scroll-grid {
	display: grid;
	grid-template-columns: repeat(4, clamp(240px, 18vw, 360px));
	gap: clamp(22px, 2.4vw, 44px);
	align-items: center;
	justify-content: center;
	width: min(84vw, 1680px);
}

.diy-scroll-card {
	position: relative;
	width: clamp(240px, 18vw, 360px);
	height: clamp(420px, 58vh, 720px);
	display: flex;
	flex-direction: column;
	cursor: pointer;
	transition: transform 0.22s ease, filter 0.22s ease;
}

.diy-scroll-card:hover {
	transform: translateY(-10px) scale(1.025);
	filter: drop-shadow(0 18px 28px rgba(56, 33, 12, 0.48));
}

.diy-scroll-roller {
	height: clamp(16px, 1.5vh, 22px);
	margin: 0 -12px;
	border-radius: 10px;
	background: linear-gradient(180deg, #9a6c3a 0%, #5b3a1d 55%, #3b230f 100%);
	border: 1.5px solid #d4a65a;
	box-shadow: 0 3px 10px rgba(0, 0, 0, 0.42);
	position: relative;
	z-index: 2;
	flex-shrink: 0;
}

.diy-scroll-roller::before,
.diy-scroll-roller::after {
	content: "";
	position: absolute;
	top: 2px;
	width: 14px;
	height: calc(100% - 4px);
	border-radius: 3px;
	background: linear-gradient(180deg, #e0b96e, #8a5c22);
}
.diy-scroll-roller::before { left: -7px; }
.diy-scroll-roller::after { right: -7px; }

.diy-scroll-inner {
	flex: 1;
	position: relative;
	overflow: hidden;
	background: linear-gradient(180deg, #f3e4c4 0%, #dfc494 58%, #3c2614 100%);
	border-left: 6px solid #c9a66b;
	border-right: 6px solid #c9a66b;
	box-shadow: inset 0 0 28px rgba(84, 52, 20, 0.35), 0 10px 24px rgba(42, 24, 10, 0.35);
	display: flex;
	flex-direction: column;
	justify-content: flex-end;
	align-items: center;
	padding: 24px 16px clamp(26px, 3.2vh, 42px);
}

.diy-scroll-art {
	position: absolute;
	inset: 10px 10px 108px 10px;
	border: 1px solid rgba(138, 96, 44, 0.45);
	background-size: cover;
	background-position: center 15%;
	opacity: 0.94;
	filter: sepia(0.24) contrast(1.05);
}

.diy-scroll-art::after {
	content: "";
	position: absolute;
	inset: 0;
	background: linear-gradient(180deg, rgba(243, 228, 196, 0.06) 0%, rgba(52, 33, 16, 0.85) 100%);
}

.diy-scroll-seal {
	position: absolute;
	top: 20px;
	right: 20px;
	z-index: 2;
	width: clamp(32px, 2.2vw, 40px);
	padding: 6px 4px;
	border: 1.5px solid #b53226;
	background: rgba(158, 42, 34, 0.9);
	color: #fae6c3;
	font-size: clamp(14px, 0.95vw, 17px);
	line-height: 1.2;
	text-align: center;
	border-radius: 4px;
	box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

.diy-scroll-title {
	position: relative;
	z-index: 2;
	font-size: clamp(28px, 2.2vw, 44px);
	font-weight: 800;
	letter-spacing: 5px;
	color: var(--diy-gold-bright);
	text-shadow: 0 3px 12px rgba(0, 0, 0, 0.88);
}

.diy-scroll-sub {
	position: relative;
	z-index: 2;
	margin-top: 8px;
	font-size: clamp(16px, 1.1vw, 22px);
	letter-spacing: 2px;
	color: #efe1c2;
	text-shadow: 0 1px 5px rgba(0, 0, 0, 0.85);
}

/* 底部极简双入口导航栏 */
.diy-lobby-footer {
	position: relative;
	z-index: 2;
	padding: 12px 24px clamp(18px, 2.4vh, 30px);
	display: flex;
	justify-content: center;
	flex-shrink: 0;
}

.diy-footer-dock {
	display: inline-flex;
	gap: clamp(18px, 1.8vw, 32px);
	padding: 12px clamp(26px, 2.4vw, 42px);
	border-radius: 14px 14px 6px 6px;
	background: linear-gradient(180deg, #4b321e 0%, #2e1d10 100%);
	border: 2px solid var(--diy-gold-mid);
	box-shadow: 0 10px 28px rgba(24, 13, 4, 0.52);
}

.diy-footer-dock .diy-btn {
	width: clamp(180px, 13vw, 260px);
	height: clamp(58px, 5vh, 66px);
	font-size: clamp(20px, 1.25vw, 22px);
	letter-spacing: 3px;
}

/* ========== 模块二：武将图鉴（高分屏饱满网格） ========== */
.diy-search-box {
	display: flex;
	align-items: center;
	background: rgba(24, 15, 8, 0.78);
	border: 1.5px solid var(--diy-gold-mid);
	border-radius: 8px;
	padding: 0 16px;
	width: clamp(280px, 22vw, 420px);
	height: clamp(44px, 3.8vh, 48px);
}

.diy-search-box input {
	flex: 1;
	background: transparent;
	border: none;
	outline: none;
	color: #fae9c8;
	font-family: var(--diy-font);
	font-size: clamp(16px, 1vw, 18px);
}

.diy-search-box input::placeholder {
	color: #b79c73;
}

.diy-codex-layout {
	position: relative;
	z-index: 1;
	flex: 1;
	min-height: 0;
	display: flex;
	overflow: hidden;
	padding: clamp(18px, 2vh, 28px) clamp(22px, 2.2vw, 36px);
	gap: clamp(18px, 1.8vw, 28px);
}

.diy-pack-sidebar {
	width: clamp(240px, 16vw, 320px);
	flex-shrink: 0;
	background: linear-gradient(180deg, #432c1a 0%, #2d1c10 100%);
	border: 2px solid var(--diy-gold-mid);
	border-radius: 10px;
	padding: 14px 12px;
	overflow-y: auto;
	display: flex;
	flex-direction: column;
	gap: 10px;
	box-shadow: 0 6px 18px rgba(32, 18, 8, 0.38);
}

.diy-pack-tab {
	cursor: pointer;
	min-height: clamp(52px, 4.4vh, 58px);
	padding: 10px 16px;
	border-radius: 7px;
	border: 1px solid rgba(201, 151, 70, 0.35);
	background: rgba(78, 52, 30, 0.55);
	color: #e9d7b5;
	font-size: clamp(18px, 1.1vw, 20px);
	display: flex;
	align-items: center;
	justify-content: space-between;
	transition: all 0.14s ease;
}

.diy-pack-tab:hover {
	background: rgba(118, 79, 44, 0.72);
}

.diy-pack-tab.active {
	background: linear-gradient(180deg, #e5bc69 0%, #b88231 100%);
	color: #2c1908;
	font-weight: 700;
	border-color: #fae1a5;
	box-shadow: 0 2px 10px rgba(229, 188, 105, 0.4);
}

.diy-pack-count {
	font-size: clamp(14px, 0.9vw, 16px);
	padding: 3px 10px;
	border-radius: 12px;
	background: rgba(0, 0, 0, 0.28);
}

.diy-codex-grid-wrap {
	flex: 1;
	overflow-y: auto;
	background: rgba(246, 238, 220, 0.65);
	border: 2px solid rgba(138, 96, 44, 0.45);
	border-radius: 10px;
	padding: clamp(18px, 1.8vw, 28px);
	box-shadow: inset 0 0 22px rgba(102, 68, 32, 0.14);
}

.diy-codex-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(clamp(160px, 11vw, 210px), 1fr));
	gap: clamp(16px, 1.4vw, 24px);
}

/* 武将卡片（仅头像 + 势力 + 名称 + 体力勾玉，自然竖版 3:4.2） */
.diy-general-card {
	position: relative;
	aspect-ratio: 3 / 4.2;
	width: 100%;
	border-radius: 10px;
	overflow: hidden;
	cursor: pointer;
	border: 2.5px solid #8a6434;
	background: #2b1d12;
	box-shadow: 0 5px 14px rgba(38, 22, 10, 0.36);
	transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.diy-general-card:hover {
	transform: translateY(-5px);
	box-shadow: 0 12px 24px rgba(38, 22, 10, 0.52);
}

.diy-general-card.selected {
	box-shadow: 0 0 0 3.5px #f5cf73, 0 0 26px rgba(245, 207, 115, 0.9);
	transform: translateY(-4px);
}

.diy-general-card img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center 15%;
	display: block;
}

.diy-general-group {
	position: absolute;
	top: 8px;
	left: 8px;
	width: clamp(32px, 2.1vw, 38px);
	height: clamp(32px, 2.1vw, 38px);
	border-radius: 50%;
	border: 1.5px solid #f2cf7e;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: clamp(15px, 1vw, 18px);
	font-weight: 800;
	box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
}

.diy-general-hp {
	position: absolute;
	right: 8px;
	bottom: 42px;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.diy-magatama {
	width: clamp(14px, 0.95vw, 17px);
	height: clamp(14px, 0.95vw, 17px);
	border-radius: 50% 50% 50% 0;
	transform: rotate(-45deg);
	background: radial-gradient(circle at 35% 35%, #a8f07f 0%, #3d9926 70%, #1d5710 100%);
	border: 1px solid #e6ffd4;
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);
}

.diy-magatama.lost {
	background: radial-gradient(circle at 35% 35%, #756b5e 0%, #3d352c 100%);
	border-color: #a69986;
}

.diy-general-namebar {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	padding: 8px 10px;
	background: linear-gradient(180deg, rgba(22, 13, 6, 0) 0%, rgba(22, 13, 6, 0.9) 42%, rgba(16, 9, 4, 0.97) 100%);
	color: #fae9c3;
	text-align: center;
	font-size: clamp(18px, 1.1vw, 20px);
	font-weight: 700;
	letter-spacing: 2px;
	text-shadow: 0 1px 5px #000;
}

/* ========== 模块三：模式房间（饱满大气） ========== */
.diy-room-layout {
	position: relative;
	z-index: 1;
	flex: 1;
	min-height: 0;
	display: flex;
	padding: clamp(18px, 2.2vh, 30px) clamp(24px, 2.4vw, 40px);
	gap: clamp(20px, 2vw, 32px);
	overflow: hidden;
}

.diy-room-left {
	width: clamp(280px, 19vw, 360px);
	flex-shrink: 0;
	background: linear-gradient(180deg, #432c1a 0%, #2b1a0e 100%);
	border: 2px solid var(--diy-gold-mid);
	border-radius: 12px;
	padding: clamp(20px, 2vh, 28px) clamp(18px, 1.6vw, 26px);
	color: #f4e4c1;
	display: flex;
	flex-direction: column;
	gap: 20px;
	box-shadow: 0 8px 24px rgba(28, 16, 6, 0.45);
	font-size: clamp(17px, 1.05vw, 19px);
}

.diy-room-left h3 {
	margin: 0;
	font-size: clamp(22px, 1.45vw, 26px);
	color: var(--diy-gold-bright);
	text-align: center;
	padding-bottom: 14px;
	border-bottom: 1px solid rgba(201, 151, 70, 0.35);
	letter-spacing: 3px;
}

.diy-room-opt {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	font-size: clamp(17px, 1.05vw, 19px);
}

.diy-room-notice {
	padding: 12px 14px;
	border-radius: 8px;
	background: rgba(201, 151, 70, 0.14);
	border: 1px solid rgba(201, 151, 70, 0.42);
	color: #f3d79b;
	font-size: clamp(14px, 0.95vw, 16px);
	line-height: 1.6;
}

.diy-seg-group {
	display: flex;
	border: 1.5px solid var(--diy-gold-mid);
	border-radius: 8px;
	overflow: hidden;
	width: 100%;
}

.diy-seg-btn {
	flex: 1;
	padding: 10px 0;
	text-align: center;
	cursor: pointer;
	background: rgba(45, 28, 15, 0.7);
	color: #d9c39b;
	font-size: clamp(16px, 1vw, 18px);
	border: none;
	font-family: var(--diy-font);
}

.diy-seg-btn.active {
	background: linear-gradient(180deg, #e0b560, #b37d2b);
	color: #291607;
	font-weight: 700;
}

.diy-switch {
	width: 56px;
	height: 28px;
	border-radius: 14px;
	background: #5c422c;
	border: 1.5px solid #9e7744;
	position: relative;
	cursor: pointer;
	transition: background 0.16s ease;
	flex-shrink: 0;
}

.diy-switch.on {
	background: #488a3c;
	border-color: #9be089;
}

.diy-switch::after {
	content: "";
	position: absolute;
	top: 2px;
	left: 2px;
	width: 21px;
	height: 21px;
	border-radius: 50%;
	background: #fae9c5;
	transition: transform 0.16s ease;
}

.diy-switch.on::after {
	transform: translateX(28px);
}

.diy-room-stage {
	flex: 1;
	background: linear-gradient(180deg, #f6eedb 0%, #ead8b5 100%);
	border: 4px solid #6b4728;
	border-radius: 12px;
	box-shadow: inset 0 0 36px rgba(102, 68, 32, 0.2), 0 8px 26px rgba(32, 18, 6, 0.35);
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.diy-room-banner {
	align-self: center;
	margin-top: 16px;
	padding: 8px 46px;
	background: linear-gradient(180deg, #5d3d22, #3b2412);
	border: 1.5px solid var(--diy-gold-mid);
	border-radius: 24px;
	color: var(--diy-gold-bright);
	font-size: clamp(20px, 1.4vw, 26px);
	font-weight: 700;
	letter-spacing: 4px;
	flex-shrink: 0;
}

.diy-seats-grid {
	flex: 1;
	min-height: 0;
	padding: clamp(18px, 2.2vh, 32px) clamp(24px, 2.5vw, 44px);
	display: grid;
	gap: clamp(18px, 1.8vw, 32px);
	align-content: center;
	justify-items: center;
	overflow-y: auto;
}

.diy-seats-grid.cols-2 { grid-template-columns: repeat(2, clamp(220px, 16vw, 310px)); justify-content: center; }
.diy-seats-grid.cols-3 { grid-template-columns: repeat(3, clamp(220px, 16vw, 310px)); justify-content: center; }
.diy-seats-grid.cols-4 { grid-template-columns: repeat(4, clamp(195px, 14vw, 270px)); justify-content: center; }

.diy-seat-card {
	width: 100%;
	height: clamp(260px, 34vh, 400px);
	border-radius: 12px;
	border: 2.5px solid #8c6434;
	background: linear-gradient(180deg, #fbf4e4 0%, #e7d2a8 100%);
	padding: clamp(16px, 1.6vh, 24px) 16px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: space-between;
	position: relative;
	box-shadow: 0 6px 18px rgba(45, 26, 10, 0.24);
	transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.diy-seats-grid.cols-4 .diy-seat-card {
	height: clamp(220px, 29vh, 320px);
}

.diy-seat-card.clickable {
	cursor: pointer;
}

.diy-seat-card.clickable:hover {
	transform: translateY(-4px);
	box-shadow: 0 10px 24px rgba(45, 26, 10, 0.36);
}

.diy-seat-card.waiting {
	border-style: dashed;
	background: rgba(246, 238, 220, 0.55);
}

.diy-seat-badge {
	position: absolute;
	top: 10px;
	right: 10px;
	padding: 3px 10px;
	border-radius: 5px;
	font-size: clamp(13px, 0.85vw, 15px);
	font-weight: 700;
	color: #fff;
	background: #488a3c;
}

.diy-seat-badge.host { background: #a83226; }
.diy-seat-badge.agent { background: #8c5a19; }
.diy-seat-badge.waiting { background: #7a6a58; }

.diy-seat-avatar {
	width: clamp(96px, 7vw, 120px);
	height: clamp(96px, 7vw, 120px);
	border-radius: 50%;
	border: 3px solid var(--diy-gold-mid);
	background: linear-gradient(145deg, #5c3d22, #362212);
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: clamp(38px, 2.8vw, 50px);
	color: var(--diy-gold-bright);
	margin: 6px 0;
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
}

.diy-seat-num {
	font-size: clamp(15px, 0.95vw, 17px);
	color: var(--diy-ink-soft);
	font-weight: 700;
}

.diy-seat-label {
	font-size: clamp(19px, 1.2vw, 22px);
	font-weight: 700;
	color: var(--diy-ink);
	text-align: center;
}

.diy-seat-hint {
	font-size: clamp(12px, 0.82vw, 14px);
	color: #7c5c36;
	text-align: center;
	line-height: 1.4;
}

.diy-room-footer {
	min-height: clamp(76px, 6.4vh, 84px);
	padding: 12px clamp(20px, 2vw, 32px);
	background: linear-gradient(180deg, #4b321e, #2f1d10);
	border-top: 2px solid var(--diy-gold-mid);
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 14px;
	flex-shrink: 0;
}

.diy-room-footer .diy-btn {
	height: clamp(50px, 4.4vh, 56px);
	padding: 0 clamp(20px, 1.8vw, 30px);
	font-size: clamp(18px, 1.1vw, 20px);
}

/* ========== 弹窗（武将详情 / 设置 / 联机邀请 / 退出确认） ========== */
.diy-modal-backdrop {
	position: fixed;
	inset: 0;
	width: 100vw;
	height: 100vh;
	box-sizing: border-box;
	z-index: 100020;
	background: rgba(18, 10, 4, 0.72);
	backdrop-filter: blur(4px);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 24px;
	font-family: var(--diy-font);
}

.diy-modal {
	background: linear-gradient(180deg, #f6eedc 0%, #e7d4b0 100%);
	border: 3px solid #6b4728;
	border-radius: 14px;
	box-shadow: 0 22px 56px rgba(0, 0, 0, 0.65);
	color: var(--diy-ink);
	width: clamp(760px, 58vw, 1080px);
	max-width: 94vw;
	max-height: 82vh;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.diy-modal.diy-modal-sm {
	width: clamp(500px, 38vw, 660px);
}

.diy-modal-header {
	padding: 16px 24px;
	background: linear-gradient(180deg, #4b321e, #332012);
	border-bottom: 2px solid var(--diy-gold-mid);
	color: var(--diy-gold-bright);
	display: flex;
	align-items: center;
	justify-content: space-between;
	font-size: clamp(22px, 1.45vw, 28px);
	font-weight: 700;
	letter-spacing: 2px;
	flex-shrink: 0;
}

.diy-modal-close {
	cursor: pointer;
	background: transparent;
	border: none;
	color: #f3d79b;
	font-size: 28px;
	line-height: 1;
	padding: 2px 10px;
}

.diy-modal-body {
	padding: clamp(20px, 2vw, 28px);
	overflow-y: auto;
	display: flex;
	flex-direction: column;
	gap: 16px;
	font-size: clamp(16px, 1vw, 18px);
}

.diy-detail-layout {
	display: flex;
	gap: clamp(22px, 2vw, 32px);
	align-items: flex-start;
}

.diy-detail-portrait {
	width: clamp(240px, 18vw, 340px);
	aspect-ratio: 3 / 4.2;
	border-radius: 10px;
	overflow: hidden;
	border: 3px solid #7a5533;
	flex-shrink: 0;
	background: #2b1d12;
	box-shadow: 0 8px 20px rgba(0, 0, 0, 0.32);
}

.diy-detail-portrait img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center 15%;
}

.diy-detail-info {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.diy-skill-box {
	padding: 12px 16px;
	border-radius: 8px;
	background: rgba(255, 250, 240, 0.78);
	border: 1px solid rgba(138, 96, 44, 0.35);
}

.diy-skill-title {
	font-size: clamp(20px, 1.2vw, 22px);
	font-weight: 700;
	color: #8c2c20;
	margin-bottom: 6px;
}

.diy-skill-desc {
	font-size: clamp(17px, 1.05vw, 19px);
	line-height: 1.7;
	color: #362414;
}

/* ========== 模块四：定制选将界面（100vh 严禁底栏裁切，恢复自然竖版卡片） ========== */
#diy-choose-overlay {
	position: fixed;
	inset: 0;
	width: 100vw;
	height: 100vh;
	box-sizing: border-box;
	z-index: 99995;
	font-family: var(--diy-font);
	background: rgba(24, 15, 7, 0.9);
	backdrop-filter: blur(5px);
	display: flex;
	flex-direction: column;
	overflow: hidden;
	padding: clamp(14px, 1.5vh, 22px) clamp(20px, 2vw, 34px);
	color: #f6ead2;
}

.diy-choose-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 12px 22px;
	background: linear-gradient(180deg, #4b321e, #332012);
	border: 1.5px solid var(--diy-gold-mid);
	border-radius: 10px;
	margin-bottom: 12px;
	flex-shrink: 0;
}

.diy-choose-main {
	flex: 1;
	min-height: 0;
	display: flex;
	gap: clamp(16px, 1.6vw, 26px);
	overflow: hidden;
}

.diy-choose-pool {
	flex: 1;
	min-width: 0;
	min-height: 0;
	background: rgba(246, 238, 220, 0.95);
	border: 3px solid #6b4728;
	border-radius: 12px;
	padding: clamp(14px, 1.4vw, 22px);
	display: flex;
	flex-direction: column;
	overflow: hidden;
	color: var(--diy-ink);
}

/* 10 选 1：2 行 × 5 列撑满中间主区域，自然竖版比例绝不压扁 */
.diy-choose-grid-10 {
	flex: 1;
	min-height: 0;
	display: grid;
	grid-template-columns: repeat(5, minmax(0, 1fr));
	grid-template-rows: repeat(2, minmax(0, 1fr));
	gap: clamp(12px, 1.2vw, 20px);
	align-items: stretch;
}

.diy-choose-grid-10 .diy-general-card {
	aspect-ratio: auto;
	height: 100%;
	width: 100%;
}

/* 身份场点将：滚动响应式竖版网格 */
.diy-choose-grid-pointpick {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(clamp(150px, 10.5vw, 195px), 1fr));
	gap: clamp(14px, 1.2vw, 20px);
	align-content: start;
	padding-right: 4px;
}

.diy-choose-side {
	width: clamp(340px, 24vw, 460px);
	flex-shrink: 0;
	min-height: 0;
	display: flex;
	flex-direction: column;
	gap: 14px;
	overflow: hidden;
}

.diy-choose-preview {
	flex: 1;
	min-height: 0;
	background: linear-gradient(180deg, #f6eedc, #e7d4b0);
	border: 2.5px solid #7a5533;
	border-radius: 12px;
	padding: 16px 18px;
	color: var(--diy-ink);
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.diy-choose-preview-scroll {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.diy-choose-preview .diy-skill-title {
	font-size: 20px;
}

.diy-choose-preview .diy-skill-desc {
	font-size: clamp(17px, 1vw, 18px);
	line-height: 1.65;
}

.diy-teammate-box {
	flex-shrink: 0;
	background: linear-gradient(180deg, #3c2716, #28190d);
	border: 2px solid var(--diy-gold-mid);
	border-radius: 12px;
	padding: 14px;
	color: #f6e7c8;
}

.diy-teammate-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 10px;
	margin-top: 10px;
}

.diy-tm-card {
	position: relative;
	aspect-ratio: 3 / 3.8;
	border-radius: 7px;
	overflow: hidden;
	border: 2px solid #8c6434;
	cursor: pointer;
}

.diy-tm-card img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center 15%;
}

.diy-tm-card.recommended {
	border-color: #ffe07d;
	box-shadow: 0 0 16px rgba(255, 224, 125, 0.9);
}

.diy-tm-tag {
	position: absolute;
	top: 4px;
	right: 4px;
	background: #b53226;
	color: #fff3d6;
	font-size: 12px;
	padding: 2px 6px;
	border-radius: 4px;
	font-weight: 700;
}

/* 选将底部固定栏（height: 76px，含倒计时读条与固定大号确认按钮） */
.diy-choose-footer {
	flex-shrink: 0;
	height: 76px;
	margin-top: 12px;
	padding: 0 18px;
	background: linear-gradient(180deg, #4b321e, #2f1d10);
	border: 1.5px solid var(--diy-gold-mid);
	border-radius: 10px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24px;
}

.diy-choose-footer-left {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.diy-timer-bar-wrap {
	height: 10px;
	background: rgba(255, 255, 255, 0.16);
	border-radius: 5px;
	overflow: hidden;
}

.diy-timer-bar-fill {
	height: 100%;
	background: linear-gradient(90deg, #e5bc69, #d96b2b);
	transition: width 0.25s linear;
}

#diy-confirm-pick-btn {
	width: 180px;
	height: 52px;
	font-size: 20px;
	flex-shrink: 0;
	letter-spacing: 3px;
}

/* ========== 模块五：局内轻量 UI 注入（高分屏同步放大） ========== */
/* 1. 开局 4 次免费刷牌条 */
#diy-mulligan-bar {
	position: fixed;
	left: 50%;
	bottom: clamp(230px, 24vh, 320px);
	transform: translateX(-50%);
	z-index: 99980;
	font-family: var(--diy-font);
	background: linear-gradient(180deg, rgba(67, 44, 26, 0.96), rgba(40, 25, 13, 0.96));
	border: 2px solid var(--diy-gold-mid);
	border-radius: 14px;
	padding: 14px 28px;
	box-shadow: 0 12px 34px rgba(0, 0, 0, 0.62);
	display: flex;
	align-items: center;
	gap: 20px;
	color: #fae8c3;
	font-size: clamp(18px, 1.1vw, 20px);
}

#diy-mulligan-bar .diy-btn {
	min-width: 116px;
	height: 46px;
	font-size: clamp(18px, 1.05vw, 20px);
}

/* 2. 右上角精简三项折叠菜单 */
#diy-ingame-menu-wrap {
	position: fixed;
	top: 16px;
	right: 20px;
	z-index: 99985;
	font-family: var(--diy-font);
}

#diy-menu-toggle {
	height: clamp(46px, 4vh, 52px);
	padding: 0 22px;
	font-size: clamp(17px, 1.05vw, 19px);
}

.diy-menu-dropdown {
	position: absolute;
	top: calc(100% + 8px);
	right: 0;
	width: 180px;
	background: linear-gradient(180deg, #4b321e, #2f1d10);
	border: 2px solid var(--diy-gold-mid);
	border-radius: 10px;
	padding: 8px;
	display: flex;
	flex-direction: column;
	gap: 6px;
	box-shadow: 0 12px 30px rgba(0, 0, 0, 0.58);
}

.diy-menu-item {
	cursor: pointer;
	height: clamp(46px, 4vh, 52px);
	padding: 0 14px;
	border-radius: 6px;
	color: #fae8c3;
	font-size: clamp(17px, 1.05vw, 19px);
	text-align: left;
	border: 1px solid transparent;
	background: transparent;
	font-family: var(--diy-font);
	display: flex;
	align-items: center;
	gap: 8px;
}

.diy-menu-item:hover {
	background: rgba(201, 151, 70, 0.26);
	border-color: rgba(201, 151, 70, 0.55);
}

/* 3. 左下角互动道具与聊天入口（竖排靠左，与右下角角色头像彻底分离） */
#diy-ingame-bottom-left {
	position: fixed;
	left: 18px;
	bottom: 24px;
	z-index: 99985;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
	font-family: var(--diy-font);
}

.diy-round-icon-btn {
	width: clamp(52px, 3.6vw, 58px);
	height: clamp(52px, 3.6vw, 58px);
	border-radius: 50%;
	border: 2px solid var(--diy-gold-mid);
	background: linear-gradient(180deg, #5d3d22, #382211);
	color: #fae8c3;
	font-size: clamp(24px, 1.6vw, 28px);
	cursor: pointer;
	display: flex;
	align-items: center;
	justify-content: center;
	box-shadow: 0 5px 14px rgba(0, 0, 0, 0.48);
	transition: transform 0.14s ease;
}

.diy-round-icon-btn:hover {
	transform: scale(1.08);
}

#diy-prop-panel {
	position: fixed;
	left: 20px;
	bottom: 88px;
	z-index: 99986;
	background: linear-gradient(180deg, #4b321e, #2f1d10);
	border: 2px solid var(--diy-gold-mid);
	border-radius: 12px;
	padding: 16px 18px;
	color: #fae8c3;
	font-family: var(--diy-font);
	box-shadow: 0 12px 30px rgba(0, 0, 0, 0.58);
	min-width: 300px;
	font-size: 16px;
}

.diy-prop-projectile {
	position: fixed;
	z-index: 100050;
	font-size: 46px;
	pointer-events: none;
	filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.55));
	will-change: transform, opacity;
}

.diy-prop-burst {
	position: fixed;
	z-index: 100051;
	font-size: 30px;
	font-weight: 800;
	color: #ffe285;
	text-shadow: 0 2px 8px #000;
	pointer-events: none;
	animation: diyBurstPop 0.85s ease-out forwards;
}

@keyframes diyBurstPop {
	0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
	60% { transform: translate(-50%, -95%) scale(1.25); opacity: 1; }
	100% { transform: translate(-50%, -135%) scale(1.0); opacity: 0; }
}

/* 4. 全局 Enter 聊天框与记录 */
#diy-chat-box {
	position: fixed;
	left: 20px;
	bottom: 88px;
	z-index: 99988;
	width: clamp(360px, 26vw, 460px);
	background: linear-gradient(180deg, rgba(56, 36, 20, 0.96), rgba(33, 20, 10, 0.97));
	border: 2px solid var(--diy-gold-mid);
	border-radius: 12px;
	padding: 14px 16px;
	color: #f6e7c8;
	font-family: var(--diy-font);
	box-shadow: 0 14px 34px rgba(0, 0, 0, 0.62);
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.diy-chat-log {
	max-height: 180px;
	overflow-y: auto;
	font-size: 15px;
	line-height: 1.55;
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.diy-chat-input-row {
	display: flex;
	gap: 10px;
}

.diy-chat-input-row input {
	flex: 1;
	background: rgba(20, 12, 6, 0.78);
	border: 1.5px solid var(--diy-gold-mid);
	border-radius: 6px;
	padding: 8px 12px;
	color: #fff2d6;
	font-family: var(--diy-font);
	font-size: 16px;
	outline: none;
}

.diy-speech-bubble {
	position: fixed;
	z-index: 100040;
	max-width: 280px;
	padding: 9px 14px;
	border-radius: 10px;
	background: linear-gradient(180deg, #fbf3df, #e8d3a8);
	border: 2px solid #8c5e20;
	color: #2c1a0a;
	font-family: var(--diy-font);
	font-size: 15px;
	font-weight: 700;
	box-shadow: 0 6px 16px rgba(0, 0, 0, 0.48);
	pointer-events: none;
	animation: diyBubbleIn 0.2s ease-out;
}

@keyframes diyBubbleIn {
	from { opacity: 0; transform: translate(-50%, 6px) scale(0.92); }
	to { opacity: 1; transform: translate(-50%, 0) scale(1); }
}

/* ========== 乐进【先登】观星式可拖拽阶段排序弹窗（国风宣纸暖金 + 2K/4K 响应式） ========== */
.diy-xd-backdrop {
	position: fixed !important;
	inset: 0 !important;
	z-index: 100060 !important;
	background: rgba(18, 12, 6, 0.72) !important;
	display: flex !important;
	align-items: center !important;
	justify-content: center !important;
	font-family: var(--diy-font) !important;
}
.diy-xd-backdrop div {
	position: static !important;
	box-sizing: border-box !important;
}
.diy-xd-modal {
	width: clamp(680px, 68vw, 1180px);
	padding: clamp(20px, 2vw, 32px);
	border-radius: 16px;
	background: linear-gradient(180deg, rgba(248, 236, 208, 0.98), rgba(226, 204, 162, 0.98));
	border: 3px solid #8c5e20;
	box-shadow: 0 20px 54px rgba(0, 0, 0, 0.65);
	display: flex;
	flex-direction: column;
	gap: 20px;
}
.diy-xd-header {
	text-align: center;
}
.diy-xd-title {
	font-size: clamp(22px, 1.8vw, 30px);
	font-weight: 900;
	color: #3d210b;
	letter-spacing: 3px;
}
.diy-xd-sub {
	margin-top: 6px;
	font-size: clamp(14px, 1vw, 17px);
	color: #6b4724;
}
.diy-xd-track {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 12px;
	flex-wrap: wrap;
	padding: 18px 14px;
	border-radius: 12px;
	background: rgba(94, 62, 28, 0.12);
	border: 1.5px dashed rgba(140, 94, 32, 0.55);
}
.diy-xd-fixed {
	min-width: 96px;
	height: clamp(104px, 11vh, 134px);
	padding: 10px 12px;
	border-radius: 10px;
	background: rgba(68, 52, 36, 0.85);
	border: 2px solid #9e835a;
	color: #e8d9bc;
	font-size: clamp(14px, 1vw, 17px);
	font-weight: 800;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	text-align: center;
	opacity: 0.85;
	user-select: none;
}
.diy-xd-fixed span {
	font-size: 12px;
	font-weight: 500;
	color: #cbb489;
	margin-top: 4px;
}
.diy-xd-list {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 12px;
	flex-wrap: wrap;
}
.diy-xd-card {
	width: clamp(102px, 8.5vw, 136px);
	height: clamp(108px, 12vh, 142px);
	padding: 10px;
	border-radius: 11px;
	border: 2.5px solid #f2cf7e;
	color: #fff8e7;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 8px;
	cursor: grab;
	user-select: none;
	box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
	transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease;
}
.diy-xd-card:hover {
	transform: translateY(-4px);
	box-shadow: 0 10px 22px rgba(0, 0, 0, 0.45);
}
.diy-xd-card.is-selected {
	border-color: #ffe875;
	box-shadow: 0 0 0 4px rgba(255, 224, 102, 0.75), 0 10px 24px rgba(0, 0, 0, 0.5);
	transform: translateY(-6px) scale(1.05);
}
.diy-xd-card.is-dragging {
	opacity: 0.45;
}
.diy-xd-judge {
	background: linear-gradient(180deg, #6b3fa0, #43236d);
}
.diy-xd-draw {
	background: linear-gradient(180deg, #2b8a57, #195736);
}
.diy-xd-use {
	background: linear-gradient(180deg, #b83227, #7a1b14);
}
.diy-xd-discard {
	background: linear-gradient(180deg, #3a6073, #203947);
}
.diy-xd-order {
	width: 26px;
	height: 26px;
	border-radius: 50%;
	background: rgba(0, 0, 0, 0.35);
	border: 1px solid rgba(255, 232, 168, 0.7);
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-size: 14px;
	font-weight: 800;
}
.diy-xd-name {
	font-size: clamp(15px, 1.15vw, 19px);
	font-weight: 800;
	text-align: center;
	text-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);
}
.diy-xd-footer {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 18px;
}
.diy-xd-btn {
	min-width: 140px;
	height: 46px;
	padding: 0 24px;
	border-radius: 8px;
	font-family: var(--diy-font);
	font-size: 18px;
	font-weight: 800;
	cursor: pointer;
	border: 2px solid #8c5e20;
}
.diy-xd-btn-sub {
	background: linear-gradient(180deg, #e7d4b1, #cfb280);
	color: #3d210b;
}
.diy-xd-btn-ok {
	background: linear-gradient(180deg, #c53b2c, #8c1e14);
	border-color: #f2cf7e;
	color: #fff6dc;
	box-shadow: 0 4px 12px rgba(140, 30, 20, 0.45);
}

/* ========== 牌桌座次序号徽章 ========== */
.player > .diy-seat-badge {
	position: absolute !important;
	top: auto !important;
	right: auto !important;
	left: 4px !important;
	bottom: 4px !important;
	width: auto !important;
	height: auto !important;
	min-width: 0 !important;
	min-height: 0 !important;
	display: inline-block !important;
	z-index: 18 !important;
	pointer-events: none !important;
	padding: 1px 6px !important;
	margin: 0 !important;
	border-radius: 4px !important;
	background: rgba(28, 17, 9, 0.85) !important;
	border: 1px solid rgba(242, 207, 126, 0.85) !important;
	color: #f7de9c !important;
	font-family: var(--diy-font) !important;
	font-size: 11px !important;
	font-weight: 800 !important;
	line-height: 1.3 !important;
	letter-spacing: 0.5px !important;
	box-shadow: 0 2px 5px rgba(0, 0, 0, 0.55) !important;
	white-space: nowrap !important;
}

/* ========== 身份场主公已选公示卡 ========== */
.diy-lord-banner {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 10px 12px;
	border-radius: 10px;
	background: linear-gradient(180deg, rgba(84, 48, 22, 0.92), rgba(52, 29, 13, 0.94));
	border: 1.5px solid #d9a74a;
	color: #fae6bd;
	flex-shrink: 0;
}
.diy-lord-banner img {
	width: 52px;
	height: 68px;
	object-fit: cover;
	object-position: top center;
	border-radius: 6px;
	border: 1.5px solid #f2cf7e;
	flex-shrink: 0;
}

/* ========== 模块一：手牌智能折叠防遮挡 & 滚轮平滑横滑 ========== */
body.diy-platform-ingame #me #handcards1 {
	overflow-y: visible !important;
	scrollbar-width: none !important;
	-ms-overflow-style: none !important;
}
body.diy-platform-ingame #me #handcards1::-webkit-scrollbar {
	display: none !important;
}
body.diy-platform-ingame #me #handcards1.diy-hand-scrollable {
	overflow-x: auto !important;
	scroll-behavior: smooth;
}
body.diy-platform-ingame #me .handcards.diy-hand-collapsed > .card {
	transition: transform 0.16s ease, box-shadow 0.16s ease !important;
	box-shadow: -3px 0 10px rgba(0, 0, 0, 0.45) !important;
}
body.diy-platform-ingame #me .handcards.diy-hand-collapsed > .card:hover {
	z-index: 55 !important;
	box-shadow: 0 -4px 16px rgba(242, 207, 126, 0.65) !important;
}
body.diy-platform-ingame #me .handcards > .card.selected {
	z-index: 60 !important;
	box-shadow: 0 0 18px rgba(255, 224, 125, 0.92) !important;
}

/* ========== 模块二 & 三：图鉴衍生机制面板 & 双原画切换鉴赏（宣纸×暗金磨砂精修） ========== */
.diy-derivation-section {
	margin-top: 10px;
	padding: 12px 16px;
	border-radius: 10px;
	background: rgba(139, 105, 65, 0.08);
	border: 1px solid rgba(168, 134, 88, 0.28);
	display: flex;
	flex-direction: column;
	gap: 4px;
}
.diy-derivation-header {
	font-size: 16px;
	font-weight: 800;
	color: #5c3314;
	display: flex;
	align-items: center;
	justify-content: space-between;
	cursor: pointer;
	user-select: none;
	border-left: 3px solid #9e3a2b;
	padding-left: 10px;
	margin-bottom: 4px;
}
.diy-derivation-item {
	padding: 9px 2px 6px;
	border-top: 1px solid rgba(168, 134, 88, 0.2);
}
.diy-derivation-item:first-child {
	border-top: none;
	padding-top: 4px;
}
.diy-derivation-title {
	font-size: 15px;
	font-weight: 700;
	color: #7d2c1e;
	margin-bottom: 3px;
}
.diy-derivation-desc {
	font-size: 14px;
	line-height: 1.65;
	color: #3d2817;
}
.diy-detail-portrait-col {
	display: flex;
	flex-direction: column;
	gap: 10px;
	flex-shrink: 0;
}
.diy-detail-portrait {
	position: relative;
	cursor: zoom-in;
}
.diy-portrait-toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
	padding: 5px 8px;
	border-radius: 8px;
	background: linear-gradient(180deg, rgba(246, 236, 214, 0.92), rgba(232, 214, 180, 0.92));
	border: 1px solid rgba(168, 134, 88, 0.55);
	color: #4a2e16;
	font-family: var(--diy-font);
	font-size: 13px;
	font-weight: 700;
	box-shadow: 0 2px 8px rgba(74, 46, 22, 0.12);
}
.diy-pt-nav-btn,
.diy-pt-zoom-btn {
	width: 26px;
	height: 26px;
	border-radius: 6px;
	border: 1px solid rgba(154, 116, 62, 0.45);
	background: rgba(139, 105, 65, 0.12);
	color: #4a2e16;
	font-size: 15px;
	font-weight: 800;
	line-height: 1;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	transition: background 0.15s ease, color 0.15s ease;
	flex-shrink: 0;
}
.diy-pt-nav-btn:hover,
.diy-pt-zoom-btn:hover {
	background: rgba(158, 58, 43, 0.16);
	color: #7d2c1e;
}
.diy-pt-label {
	flex: 1;
	text-align: center;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	font-size: 13px;
	color: #4a2e16;
}
.diy-lightbox-backdrop {
	position: fixed !important;
	inset: 0 !important;
	z-index: 100090 !important;
	background: rgba(10, 8, 6, 0.88);
	backdrop-filter: blur(10px);
	display: flex !important;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 18px;
	padding: 28px 72px;
	box-sizing: border-box;
	font-family: var(--diy-font);
}
.diy-lightbox-img {
	position: relative !important;
	max-height: 82vh;
	max-width: 90vw;
	object-fit: contain;
	border-radius: 10px;
	border: 1px solid rgba(212, 175, 106, 0.3);
	box-shadow: 0 20px 60px rgba(0, 0, 0, 0.65);
	transition: opacity 0.2s ease;
}
.diy-lightbox-img.is-fading {
	opacity: 0.2;
}
.diy-lb-close-btn {
	position: fixed !important;
	top: 24px;
	right: 28px;
	width: 42px;
	height: 42px;
	border-radius: 50%;
	background: rgba(24, 18, 13, 0.72);
	border: 1px solid rgba(212, 175, 106, 0.38);
	color: #f5dfb0;
	font-size: 24px;
	line-height: 1;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	transition: background 0.18s ease, border-color 0.18s ease;
}
.diy-lb-close-btn:hover {
	background: rgba(68, 44, 24, 0.88);
	border-color: rgba(242, 207, 126, 0.75);
}
.diy-lb-arrow {
	position: fixed !important;
	top: 50%;
	transform: translateY(-50%);
	width: 48px;
	height: 48px;
	border-radius: 50%;
	background: rgba(24, 18, 13, 0.72);
	border: 1px solid rgba(212, 175, 106, 0.38);
	color: #f5dfb0;
	font-size: 28px;
	line-height: 1;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}
.diy-lb-arrow:hover {
	background: rgba(68, 44, 24, 0.9);
	border-color: rgba(242, 207, 126, 0.8);
	transform: translateY(-50%) scale(1.06);
}
.diy-lb-prev {
	left: clamp(20px, 4vw, 56px);
}
.diy-lb-next {
	right: clamp(20px, 4vw, 56px);
}
.diy-lightbox-pill {
	position: relative !important;
	background: rgba(24, 18, 13, 0.78);
	border: 1px solid rgba(212, 175, 106, 0.32);
	border-radius: 999px;
	padding: 6px 20px;
	color: #f5e2ba;
	font-size: 15px;
	font-weight: 700;
	letter-spacing: 1px;
	display: inline-flex !important;
	align-items: center;
	gap: 14px;
	box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
	flex-shrink: 0;
}
.diy-lightbox-pill-page {
	color: #d4af6a;
	font-size: 14px;
}

/* 图鉴势力筛选栏 */
.diy-codex-filters {
	display: flex;
	align-items: center;
	gap: 14px;
	flex-wrap: wrap;
}
.diy-group-filter-bar {
	display: flex;
	align-items: center;
	gap: 6px;
}
.diy-group-pill {
	padding: 6px 12px;
	border-radius: 999px;
	border: 1.5px solid rgba(196, 152, 72, 0.45);
	background: rgba(45, 29, 17, 0.72);
	color: #edd8ad;
	font-size: 14px;
	font-weight: 700;
	cursor: pointer;
	transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease;
}
.diy-group-pill:hover {
	transform: translateY(-1px);
	border-color: #f0c96f;
}
.diy-group-pill.active {
	background: var(--pill-bg, linear-gradient(145deg, #a6742b, #6b4714));
	color: var(--pill-color, #fff4d2);
	border-color: var(--pill-border, #f0c96f);
	box-shadow: 0 0 10px rgba(212, 166, 72, 0.45);
}

/* 「魔」势力牌桌原画框与势力标（暗黑血红渐变 + 鎏金描边） */
.player[data-group="mo"],
.button.character[data-group="mo"] {
	box-shadow: 0 0 0 2px #d4a648, 0 6px 20px rgba(110, 15, 23, 0.65) !important;
}
.player[data-group="mo"] > .name,
.button.character[data-group="mo"] > .name {
	color: #f7d98b !important;
	text-shadow: 0 1px 4px #1c0306, 0 0 8px rgba(168, 22, 34, 0.85) !important;
}
.player[data-group="mo"] > .camp-wrap .camp-back,
.button.character[data-group="mo"] > .camp-wrap .camp-back,
[data-nature="mo"] {
	background: linear-gradient(145deg, #6e0f17, #220408) !important;
	color: #f7d98b !important;
	border-color: #d4a648 !important;
}
`;
	document.head.appendChild(style);
}
