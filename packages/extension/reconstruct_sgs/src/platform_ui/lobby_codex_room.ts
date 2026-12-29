import { lib, game } from "noname";
import {
	MODE_META,
	GROUP_META,
	type PlatformMode,
	type RoomConfig,
	type SeatType,
	type DiyGeneralInfo,
	getDiyGenerals,
	getDiyPackSummaries,
	createDefaultRoom,
	loadSavedRoom,
	saveRoomConfig,
	setPendingView,
	markActiveMatch,
	loadSettings,
	saveSettings,
} from "./state.ts";

const SCROLL_ART_BY_MODE: Record<PlatformMode, { portrait: string; seal: string }> = {
	two: { portrait: "extension/reconstruct_sgs/image/character/diy_cbfj_zhouyu.webp", seal: "成双" },
	identity: { portrait: "extension/reconstruct_sgs/image/character/diy_sftx_caocao.webp", seal: "军争" },
	doudizhu: { portrait: "extension/reconstruct_sgs/image/character/diy_whxh_zhangfei.webp", seal: "争雄" },
	single: { portrait: "extension/reconstruct_sgs/image/character/diy_whxh_zhaoyun.webp", seal: "单挑" },
};

function escHtml(s: string): string {
	return String(s)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function renderMagatamaHtml(hp: number, maxHp: number): string {
	const count = Math.max(1, Math.min(8, maxHp));
	let html = "";
	for (let i = 0; i < count; i++) {
		html += `<span class="diy-magatama${i >= hp ? " lost" : ""}"></span>`;
	}
	return html;
}

export function openSettingsModal(): void {
	const existing = document.getElementById("diy-settings-modal");
	if (existing) {
		existing.remove();
	}
	const settings = loadSettings();

	const backdrop = document.createElement("div");
	backdrop.id = "diy-settings-modal";
	backdrop.className = "diy-modal-backdrop";
	backdrop.innerHTML = `
		<div class="diy-modal diy-modal-sm">
			<div class="diy-modal-header">
				<span>平台设置</span>
				<button class="diy-modal-close" title="关闭">×</button>
			</div>
			<div class="diy-modal-body">
				<div class="diy-room-opt">
					<label>音效音量（<span id="diy-set-vol-val">${settings.volume}%</span>）</label>
					<input id="diy-set-vol" type="range" min="0" max="100" value="${settings.volume}" style="width:220px;accent-color:#b57f2d;" />
				</div>
				<div class="diy-room-opt">
					<label>出牌速度</label>
					<select id="diy-set-speed" style="padding:8px 12px;border-radius:6px;border:1px solid #8c6434;background:#fbf4e4;font-family:var(--diy-font);font-size:16px;">
						<option value="slow"${settings.gameSpeed === "slow" ? " selected" : ""}>慢速</option>
						<option value="normal"${settings.gameSpeed === "normal" ? " selected" : ""}>正常</option>
						<option value="fast"${settings.gameSpeed === "fast" ? " selected" : ""}>快速（推荐）</option>
						<option value="veryfast"${settings.gameSpeed === "veryfast" ? " selected" : ""}>极快</option>
					</select>
				</div>
				<div class="diy-room-opt">
					<label>牌桌背景</label>
					<select id="diy-set-bg" style="padding:8px 12px;border-radius:6px;border:1px solid #8c6434;background:#fbf4e4;font-family:var(--diy-font);font-size:16px;">
						<option value="xuanpaper"${settings.tableBg === "xuanpaper" ? " selected" : ""}>暖金宣纸</option>
						<option value="wood"${settings.tableBg === "wood" ? " selected" : ""}>古木案几</option>
						<option value="ink"${settings.tableBg === "ink" ? " selected" : ""}>墨韵江山</option>
						<option value="default"${settings.tableBg === "default" ? " selected" : ""}>原版默认</option>
					</select>
				</div>
				<div class="diy-room-opt">
					<label>牌桌缩放（高分屏适配）</label>
					<select id="diy-set-zoom" style="padding:8px 12px;border-radius:6px;border:1px solid #8c6434;background:#fbf4e4;font-family:var(--diy-font);font-size:16px;">
						<option value="auto"${settings.tableZoom === "auto" ? " selected" : ""}>自动适配（推荐）</option>
						<option value="1.0"${settings.tableZoom === "1.0" ? " selected" : ""}>100%</option>
						<option value="1.25"${settings.tableZoom === "1.25" ? " selected" : ""}>125%</option>
						<option value="1.5"${settings.tableZoom === "1.5" ? " selected" : ""}>150%</option>
						<option value="1.75"${settings.tableZoom === "1.75" ? " selected" : ""}>175%</option>
					</select>
				</div>
				<hr style="border:none;border-top:1px solid rgba(138,96,44,0.3);margin:4px 0;" />
				<div style="font-weight:700;color:#7a3e18;">AI 陪玩 Agent 接口配置（预留）</div>
				<div class="diy-room-opt">
					<label>启用外部 Agent 服务</label>
					<div id="diy-set-agent-toggle" class="diy-switch${settings.aiAgentEnabled ? " on" : ""}"></div>
				</div>
				<div class="diy-room-opt">
					<label>服务地址</label>
					<input id="diy-set-agent-url" type="text" value="${escHtml(settings.aiAgentUrl)}" placeholder="http://127.0.0.1:8787" style="flex:1;padding:6px 10px;border-radius:5px;border:1px solid #8c6434;background:#fbf4e4;font-family:monospace;" />
				</div>
				<div id="diy-set-agent-status" style="font-size:12px;color:#6e5334;">
					提示：未启动或未连接外部 Agent 服务时，AI 陪玩座位将自动降级为本地高阶规则 AI（ai_tactics.ts），零报错开局。
				</div>
				<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
					<button id="diy-set-test-btn" class="diy-btn">测试连接</button>
					<button id="diy-set-save-btn" class="diy-btn diy-btn-gold">保存设置</button>
				</div>
			</div>
		</div>
	`;

	const close = () => backdrop.remove();
	backdrop.addEventListener("click", e => {
		if (e.target === backdrop) {
			close();
		}
	});
	backdrop.querySelector(".diy-modal-close")?.addEventListener("click", close);

	const volInput = backdrop.querySelector("#diy-set-vol") as HTMLInputElement;
	const volVal = backdrop.querySelector("#diy-set-vol-val") as HTMLElement;
	volInput?.addEventListener("input", () => {
		volVal.textContent = `${volInput.value}%`;
	});

	let agentEnabled = settings.aiAgentEnabled;
	const toggleEl = backdrop.querySelector("#diy-set-agent-toggle") as HTMLElement;
	toggleEl?.addEventListener("click", () => {
		agentEnabled = !agentEnabled;
		toggleEl.classList.toggle("on", agentEnabled);
	});

	const statusEl = backdrop.querySelector("#diy-set-agent-status") as HTMLElement;
	backdrop.querySelector("#diy-set-test-btn")?.addEventListener("click", async () => {
		const url = ((backdrop.querySelector("#diy-set-agent-url") as HTMLInputElement)?.value || "").trim().replace(/\/+$/, "");
		if (!url) {
			statusEl.textContent = "请先填写服务地址。";
			return;
		}
		statusEl.textContent = "正在探测 Agent 服务...";
		try {
			const ctl = new AbortController();
			const t = setTimeout(() => ctl.abort(), 2000);
			const res = await fetch(`${url}/health`, { signal: ctl.signal });
			clearTimeout(t);
			statusEl.textContent = res.ok ? "连接成功！AI 陪玩将优先调用外部 Agent 服务。" : `服务响应异常（HTTP ${res.status}），将自动降级为本地规则 AI。`;
		} catch {
			statusEl.textContent = "暂未检测到外部 Agent 服务（自动降级为本地 ai_tactics.ts 规则 AI，不影响游玩）。";
		}
	});

	backdrop.querySelector("#diy-set-save-btn")?.addEventListener("click", () => {
		const speed = ((backdrop.querySelector("#diy-set-speed") as HTMLSelectElement)?.value || "fast") as any;
		const tableBg = ((backdrop.querySelector("#diy-set-bg") as HTMLSelectElement)?.value || "xuanpaper") as any;
		const tableZoom = ((backdrop.querySelector("#diy-set-zoom") as HTMLSelectElement)?.value || "auto") as any;
		const aiAgentUrl = ((backdrop.querySelector("#diy-set-agent-url") as HTMLInputElement)?.value || "http://127.0.0.1:8787").trim();
		saveSettings({
			volume: Number(volInput?.value ?? 70),
			gameSpeed: speed,
			tableBg,
			tableZoom,
			aiAgentEnabled: agentEnabled,
			aiAgentUrl,
		});
		close();
	});

	document.documentElement.appendChild(backdrop);
}

function openPortraitLightbox(g: DiyGeneralInfo, startIndex: number): void {
	const existing = document.getElementById("diy-portrait-lightbox");
	if (existing) {
		existing.remove();
	}
	const portraits = g.altPortraits.length ? g.altPortraits : [{ label: "默认原画", url: g.portraitUrl }];
	let idx = Math.max(0, Math.min(startIndex, portraits.length - 1));
	const isMulti = portraits.length > 1;

	const lb = document.createElement("div");
	lb.id = "diy-portrait-lightbox";
	lb.className = "diy-lightbox-backdrop";
	lb.innerHTML = `
		<button id="diy-lb-close" class="diy-lb-close-btn" type="button" title="关闭 (Esc)">×</button>
		${isMulti ? `<button id="diy-lb-prev" class="diy-lb-arrow diy-lb-prev" type="button" title="上一张 (←)">‹</button>` : ""}
		<img id="diy-lb-img" class="diy-lightbox-img" src="${escHtml(portraits[idx].url)}" alt="${escHtml(g.name)}" />
		${isMulti ? `<button id="diy-lb-next" class="diy-lb-arrow diy-lb-next" type="button" title="下一张 (→)">›</button>` : ""}
		<div class="diy-lightbox-pill">
			<span id="diy-lb-title">${escHtml(g.name)} · ${escHtml(portraits[idx].label)}</span>
			<span id="diy-lb-page" class="diy-lightbox-pill-page">${idx + 1} / ${portraits.length}</span>
		</div>
	`;

	const imgEl = lb.querySelector("#diy-lb-img") as HTMLImageElement | null;
	const titleEl = lb.querySelector("#diy-lb-title") as HTMLElement | null;
	const pageEl = lb.querySelector("#diy-lb-page") as HTMLElement | null;

	const switchTo = (nextIdx: number) => {
		if (!isMulti) {
			return;
		}
		idx = (nextIdx + portraits.length) % portraits.length;
		const cur = portraits[idx];
		if (imgEl) {
			imgEl.classList.add("is-fading");
			setTimeout(() => {
				imgEl.src = cur.url;
				imgEl.classList.remove("is-fading");
			}, 110);
		}
		if (titleEl) {
			titleEl.textContent = `${g.name} · ${cur.label}`;
		}
		if (pageEl) {
			pageEl.textContent = `${idx + 1} / ${portraits.length}`;
		}
	};

	const onKey = (e: KeyboardEvent) => {
		if (e.key === "Escape") {
			close();
		} else if (e.key === "ArrowLeft") {
			switchTo(idx - 1);
		} else if (e.key === "ArrowRight") {
			switchTo(idx + 1);
		}
	};
	const close = () => {
		window.removeEventListener("keydown", onKey);
		lb.remove();
	};
	lb.addEventListener("click", e => {
		if (e.target === lb) {
			close();
		}
	});
	lb.querySelector("#diy-lb-close")?.addEventListener("click", close);
	lb.querySelector("#diy-lb-prev")?.addEventListener("click", e => {
		e.stopPropagation();
		switchTo(idx - 1);
	});
	lb.querySelector("#diy-lb-next")?.addEventListener("click", e => {
		e.stopPropagation();
		switchTo(idx + 1);
	});
	window.addEventListener("keydown", onKey);
	document.documentElement.appendChild(lb);
}

export function openGeneralDetailModal(g: DiyGeneralInfo): void {
	const existing = document.getElementById("diy-general-detail-modal");
	if (existing) {
		existing.remove();
	}
	const gm = GROUP_META[g.group] || GROUP_META.qun;
	const portraits = g.altPortraits.length ? g.altPortraits : [{ label: "默认原画", url: g.portraitUrl }];
	let portraitIdx = 0;

	const skillsHtml = g.skillDetails
		.map(
			sk => `
			<div class="diy-skill-box">
				<div class="diy-skill-title">【${escHtml(sk.name)}】</div>
				<div class="diy-skill-desc">${escHtml(sk.desc)}</div>
			</div>
		`
		)
		.join("");

	const hasExtra = Array.isArray(g.extraMechanisms) && g.extraMechanisms.length > 0;
	const extraHtml = hasExtra
		? `
			<div class="diy-derivation-section">
				<div id="diy-deriv-toggle" class="diy-derivation-header">
					<span>衍生技 & 衍生机制说明（${g.extraMechanisms.length} 项）</span>
					<span id="diy-deriv-arrow" style="font-size:13px;color:#8c5e20;">收起 ▲</span>
				</div>
				<div id="diy-deriv-list" style="display:flex;flex-direction:column;">
					${g.extraMechanisms
						.map(
							m => `
							<div class="diy-derivation-item">
								<div class="diy-derivation-title">${escHtml(m.title)}</div>
								<div class="diy-derivation-desc">${escHtml(m.desc)}</div>
							</div>
						`
						)
						.join("")}
				</div>
			</div>
		`
		: "";

	const portraitBarHtml =
		portraits.length > 1
			? `
				<div class="diy-portrait-toolbar">
					<button id="diy-pt-prev" class="diy-pt-nav-btn" type="button" title="上一张原画">‹</button>
					<span id="diy-pt-label" class="diy-pt-label">${escHtml(portraits[0].label)} (1/${portraits.length})</span>
					<button id="diy-pt-next" class="diy-pt-nav-btn" type="button" title="下一张原画">›</button>
					<button id="diy-pt-zoom" class="diy-pt-zoom-btn" type="button" title="全屏原画鉴赏">⤢</button>
				</div>
			`
			: `
				<div class="diy-portrait-toolbar">
					<span class="diy-pt-label">点击立绘全屏鉴赏</span>
					<button id="diy-pt-zoom" class="diy-pt-zoom-btn" type="button" title="全屏原画鉴赏">⤢</button>
				</div>
			`;

	const backdrop = document.createElement("div");
	backdrop.id = "diy-general-detail-modal";
	backdrop.className = "diy-modal-backdrop";
	backdrop.innerHTML = `
		<div class="diy-modal">
			<div class="diy-modal-header">
				<span>${escHtml(g.name)}${g.title ? ` · ${escHtml(g.title)}` : ""}</span>
				<button class="diy-modal-close" title="关闭">×</button>
			</div>
			<div class="diy-modal-body">
				<div class="diy-detail-layout">
					<div class="diy-detail-portrait-col">
						<div class="diy-detail-portrait" id="diy-detail-portrait-box" style="border-color:${gm.border};" title="点击进入全屏原画鉴赏">
							<img id="diy-detail-portrait-img" src="${escHtml(portraits[0].url)}" alt="${escHtml(g.name)}" />
						</div>
						${portraitBarHtml}
					</div>
					<div class="diy-detail-info">
						<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
							<span style="padding:3px 12px;border-radius:14px;background:${gm.bg};color:${gm.color};border:1px solid ${gm.border};font-weight:700;">${gm.label}势力</span>
							<span style="font-size:15px;font-weight:700;color:#5c3d22;">体力：${escHtml(g.hpText)}</span>
							<span style="font-size:14px;color:#7a5c38;">所属将包：${escHtml(g.packName)}</span>
						</div>
						${skillsHtml}
						${extraHtml}
					</div>
				</div>
			</div>
		</div>
	`;

	const portraitImg = backdrop.querySelector("#diy-detail-portrait-img") as HTMLImageElement | null;
	const ptLabel = backdrop.querySelector("#diy-pt-label") as HTMLElement | null;
	const setPortrait = (nextIdx: number) => {
		portraitIdx = (nextIdx + portraits.length) % portraits.length;
		if (portraitImg) {
			portraitImg.src = portraits[portraitIdx].url;
		}
		if (ptLabel) {
			ptLabel.textContent = `${portraits[portraitIdx].label} (${portraitIdx + 1}/${portraits.length})`;
		}
	};
	backdrop.querySelector("#diy-pt-prev")?.addEventListener("click", e => {
		e.stopPropagation();
		setPortrait(portraitIdx - 1);
	});
	backdrop.querySelector("#diy-pt-next")?.addEventListener("click", e => {
		e.stopPropagation();
		setPortrait(portraitIdx + 1);
	});
	backdrop.querySelector("#diy-pt-zoom")?.addEventListener("click", e => {
		e.stopPropagation();
		openPortraitLightbox(g, portraitIdx);
	});
	backdrop.querySelector("#diy-detail-portrait-box")?.addEventListener("click", () => {
		openPortraitLightbox(g, portraitIdx);
	});

	const derivToggle = backdrop.querySelector("#diy-deriv-toggle");
	const derivList = backdrop.querySelector("#diy-deriv-list") as HTMLElement | null;
	const derivArrow = backdrop.querySelector("#diy-deriv-arrow") as HTMLElement | null;
	derivToggle?.addEventListener("click", () => {
		if (!derivList) {
			return;
		}
		const hidden = derivList.style.display === "none";
		derivList.style.display = hidden ? "flex" : "none";
		if (derivArrow) {
			derivArrow.textContent = hidden ? "收起 ▲" : "展开 ▼";
		}
	});

	const close = () => backdrop.remove();
	backdrop.addEventListener("click", e => {
		if (e.target === backdrop) {
			close();
		}
	});
	backdrop.querySelector(".diy-modal-close")?.addEventListener("click", close);
	document.documentElement.appendChild(backdrop);
}

function openOnlineInviteModal(room: RoomConfig, onConnectMode: () => void): void {
	const existing = document.getElementById("diy-invite-modal");
	if (existing) {
		existing.remove();
	}
	const backdrop = document.createElement("div");
	backdrop.id = "diy-invite-modal";
	backdrop.className = "diy-modal-backdrop";
	backdrop.innerHTML = `
		<div class="diy-modal" style="max-width:480px;">
			<div class="diy-modal-header">
				<span>联机邀请 · 房号 ${escHtml(room.roomCode)}</span>
				<button class="diy-modal-close" title="关闭">×</button>
			</div>
			<div class="diy-modal-body">
				<div style="font-size:15px;line-height:1.6;">
					当前房间号：<strong style="font-size:20px;color:#9e2a22;letter-spacing:2px;">${escHtml(room.roomCode)}</strong>
				</div>
				<div style="font-size:13px;color:#5c4530;line-height:1.6;">
					您可以复制房号发送给好友，或直接调用无名杀原生联机大厅（支持创建联机房间 / 输入联机服务器地址加入）。
				</div>
				<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">
					<button id="diy-copy-room-btn" class="diy-btn">复制房号</button>
					<button id="diy-native-connect-btn" class="diy-btn diy-btn-gold">进入原生联机大厅</button>
				</div>
			</div>
		</div>
	`;
	const close = () => backdrop.remove();
	backdrop.addEventListener("click", e => {
		if (e.target === backdrop) {
			close();
		}
	});
	backdrop.querySelector(".diy-modal-close")?.addEventListener("click", close);
	backdrop.querySelector("#diy-copy-room-btn")?.addEventListener("click", () => {
		try {
			navigator.clipboard?.writeText(room.roomCode);
		} catch {}
		const btn = backdrop.querySelector("#diy-copy-room-btn") as HTMLElement;
		if (btn) {
			btn.textContent = "已复制！";
		}
	});
	backdrop.querySelector("#diy-native-connect-btn")?.addEventListener("click", () => {
		close();
		onConnectMode();
	});
	document.documentElement.appendChild(backdrop);
}

/**
 * 渲染前置界面（主大厅 / 武将图鉴 / 模式房间）
 */
export class PlatformOverlayApp {
	private root: HTMLDivElement;
	private onStartMatch: (room: RoomConfig) => void;
	private onEnterConnect: () => void;
	private currentRoom: RoomConfig;
	private codexPackKey: string = "all";
	private codexGroupKey: string = "all";
	private codexQuery: string = "";

	constructor(onStartMatch: (room: RoomConfig) => void, onEnterConnect: () => void) {
		this.onStartMatch = onStartMatch;
		this.onEnterConnect = onEnterConnect;
		this.currentRoom = loadSavedRoom();

		const existing = document.getElementById("diy-platform-root") as HTMLDivElement | null;
		if (existing) {
			existing.remove();
		}
		this.root = document.createElement("div");
		this.root.id = "diy-platform-root";
		document.documentElement.appendChild(this.root);
	}

	destroy(): void {
		this.root.remove();
	}

	showLobby(): void {
		setPendingView("lobby");
		const modes: PlatformMode[] = ["two", "identity", "doudizhu", "single"];
		const cardsHtml = modes
			.map(m => {
				const meta = MODE_META[m];
				const art = SCROLL_ART_BY_MODE[m];
				return `
					<div class="diy-scroll-card" data-mode="${m}">
						<div class="diy-scroll-roller"></div>
						<div class="diy-scroll-inner">
							<div class="diy-scroll-art" style="background-image:url('${art.portrait}');"></div>
							<div class="diy-scroll-seal">${art.seal}</div>
							<div class="diy-scroll-title">${meta.title}</div>
							<div class="diy-scroll-sub">${meta.subtitle}</div>
						</div>
						<div class="diy-scroll-roller"></div>
					</div>
				`;
			})
			.join("");

		this.root.innerHTML = `
			<div class="diy-topbar">
				<div class="diy-topbar-left">
					<span class="diy-page-title">主大厅</span>
					<span class="diy-room-subtitle">重构三国杀 · DIY 武将体验平台</span>
				</div>
				<div></div>
			</div>
			<div class="diy-lobby-body">
				<div class="diy-scroll-grid">${cardsHtml}</div>
			</div>
			<div class="diy-lobby-footer">
				<div class="diy-footer-dock">
					<button id="diy-nav-codex" class="diy-btn">武将图鉴</button>
					<button id="diy-nav-settings" class="diy-btn">设置</button>
				</div>
			</div>
		`;

		this.root.querySelectorAll<HTMLElement>(".diy-scroll-card").forEach(card => {
			card.addEventListener("click", () => {
				const mode = card.dataset.mode as PlatformMode;
				if (mode) {
					this.currentRoom = createDefaultRoom(mode, this.currentRoom.mode === mode ? this.currentRoom : undefined);
					saveRoomConfig(this.currentRoom);
					this.showRoom(this.currentRoom);
				}
			});
		});

		this.root.querySelector("#diy-nav-codex")?.addEventListener("click", () => {
			this.codexPackKey = "all";
			this.codexGroupKey = "all";
			this.codexQuery = "";
			this.showCodex();
		});
		this.root.querySelector("#diy-nav-settings")?.addEventListener("click", () => openSettingsModal());
	}

	showCodex(): void {
		setPendingView("codex");
		const allGenerals = getDiyGenerals();
		const packs = getDiyPackSummaries();

		const sidebarHtml = [
			`<div class="diy-pack-tab${this.codexPackKey === "all" ? " active" : ""}" data-pack="all">
				<span>全部武将</span>
				<span class="diy-pack-count">${allGenerals.length}</span>
			</div>`,
			...packs.map(
				p => `
				<div class="diy-pack-tab${this.codexPackKey === p.key ? " active" : ""}" data-pack="${escHtml(p.key)}">
					<span>${escHtml(p.name)}</span>
					<span class="diy-pack-count">${p.ids.length}</span>
				</div>
			`
			),
		].join("");

		const groupFilterKeys = ["all", "wei", "shu", "wu", "qun", "jin", "shen", "mo"];
		const groupFilterHtml = groupFilterKeys
			.map(gk => {
				const label = gk === "all" ? "全势力" : GROUP_META[gk]?.label || gk;
				const active = this.codexGroupKey === gk ? " active" : "";
				const style =
					gk !== "all" && GROUP_META[gk]
						? ` style="--pill-bg:${GROUP_META[gk].bg};--pill-color:${GROUP_META[gk].color};--pill-border:${GROUP_META[gk].border};"`
						: "";
				return `<button class="diy-group-pill${active}" data-group="${gk}"${style}>${label}</button>`;
			})
			.join("");

		this.root.innerHTML = `
			<div class="diy-topbar">
				<div class="diy-topbar-left">
					<button id="diy-back-lobby" class="diy-btn">← 返回大厅</button>
					<span class="diy-page-title">武将图鉴</span>
				</div>
				<div class="diy-codex-filters">
					<div class="diy-group-filter-bar">${groupFilterHtml}</div>
					<div class="diy-search-box">
						<input id="diy-codex-search" type="text" value="${escHtml(this.codexQuery)}" placeholder="搜索武将名 / 技能名 / 势力..." />
					</div>
				</div>
			</div>
			<div class="diy-codex-layout">
				<div class="diy-pack-sidebar">${sidebarHtml}</div>
				<div class="diy-codex-grid-wrap">
					<div id="diy-codex-grid" class="diy-codex-grid"></div>
				</div>
			</div>
		`;

		const renderCards = () => {
			const grid = this.root.querySelector("#diy-codex-grid") as HTMLElement;
			if (!grid) {
				return;
			}
			const q = this.codexQuery.trim().toLowerCase();
			const filtered = allGenerals.filter(g => {
				if (this.codexPackKey !== "all" && g.packKey !== this.codexPackKey) {
					return false;
				}
				if (this.codexGroupKey !== "all" && g.group !== this.codexGroupKey) {
					return false;
				}
				if (!q) {
					return true;
				}
				const groupLabel = (GROUP_META[g.group]?.label || g.group).toLowerCase();
				if (
					g.name.toLowerCase().includes(q) ||
					g.title.toLowerCase().includes(q) ||
					g.packName.toLowerCase().includes(q) ||
					groupLabel === q
				) {
					return true;
				}
				return g.skillDetails.some(sk => sk.name.toLowerCase().includes(q) || sk.desc.toLowerCase().includes(q));
			});

			if (!filtered.length) {
				grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:#7a5c38;font-size:16px;">未找到匹配的 DIY 武将</div>`;
				return;
			}

			grid.innerHTML = filtered
				.map(g => {
					const gm = GROUP_META[g.group] || GROUP_META.qun;
					return `
						<div class="diy-general-card" data-gid="${escHtml(g.id)}" style="border-color:${gm.border};">
							<img src="${escHtml(g.portraitUrl)}" alt="${escHtml(g.name)}" loading="lazy" />
							<div class="diy-general-group" style="background:${gm.bg};color:${gm.color};">${gm.label}</div>
							<div class="diy-general-hp">${renderMagatamaHtml(g.hp, g.maxHp)}</div>
							<div class="diy-general-namebar">${escHtml(g.name)}</div>
						</div>
					`;
				})
				.join("");

			grid.querySelectorAll<HTMLElement>(".diy-general-card").forEach(card => {
				card.addEventListener("click", () => {
					const found = filtered.find(item => item.id === card.dataset.gid);
					if (found) {
						openGeneralDetailModal(found);
					}
				});
			});
		};

		this.root.querySelector("#diy-back-lobby")?.addEventListener("click", () => this.showLobby());
		this.root.querySelectorAll<HTMLElement>(".diy-pack-tab").forEach(tab => {
			tab.addEventListener("click", () => {
				this.codexPackKey = tab.dataset.pack || "all";
				this.root.querySelectorAll(".diy-pack-tab").forEach(t => t.classList.remove("active"));
				tab.classList.add("active");
				renderCards();
			});
		});
		this.root.querySelectorAll<HTMLElement>(".diy-group-pill").forEach(pill => {
			pill.addEventListener("click", () => {
				this.codexGroupKey = pill.dataset.group || "all";
				this.root.querySelectorAll(".diy-group-pill").forEach(p => p.classList.remove("active"));
				pill.classList.add("active");
				renderCards();
			});
		});

		const searchInput = this.root.querySelector("#diy-codex-search") as HTMLInputElement;
		searchInput?.addEventListener("input", () => {
			this.codexQuery = searchInput.value;
			renderCards();
		});

		renderCards();
	}

	showRoom(room?: RoomConfig): void {
		if (room) {
			this.currentRoom = createDefaultRoom(room.mode, room);
		}
		saveRoomConfig(this.currentRoom);
		setPendingView("room");

		const r = this.currentRoom;
		const meta = MODE_META[r.mode];
		const colsClass = r.playerCount === 2 ? "cols-2" : r.playerCount === 3 ? "cols-3" : r.playerCount === 4 ? "cols-2" : r.playerCount === 6 ? "cols-3" : "cols-4";

		const seatsHtml = r.seats
			.map((seat, idx) => {
				const isHost = seat.type === "host";
				const badgeText = isHost ? "房主" : seat.type === "agent" ? "AI陪玩" : seat.type === "waiting" ? "空位" : "已准备";
				const badgeClass = isHost ? "host" : seat.type === "agent" ? "agent" : seat.type === "waiting" ? "waiting" : "";
				const avatarGlyph = isHost ? "将" : seat.type === "agent" ? "智" : seat.type === "waiting" ? "+" : "卒";
				const typeLabel = isHost ? "房主 (玩家)" : seat.type === "agent" ? "AI 陪玩 (Agent)" : seat.type === "waiting" ? "等待联机 / 空位" : "普通人机";
				const hintText = isHost ? "当前操控玩家" : "点击切换：普通人机 / AI陪玩 / 等待联机";

				return `
					<div class="diy-seat-card${isHost ? "" : " clickable"}${seat.type === "waiting" ? " waiting" : ""}" data-seat="${idx}">
						<span class="diy-seat-badge ${badgeClass}">${badgeText}</span>
						<div class="diy-seat-num">${idx + 1}号位</div>
						<div class="diy-seat-avatar">${avatarGlyph}</div>
						<div class="diy-seat-label">${typeLabel}</div>
						<div class="diy-seat-hint">${hintText}</div>
					</div>
				`;
			})
			.join("");

		const modeSpecificLeft =
			r.mode === "identity"
				? `
					<div style="display:flex;flex-direction:column;gap:8px;">
						<span style="font-size:14px;color:#d9c39b;">身份场人数</span>
						<div class="diy-seg-group">
							<button class="diy-seg-btn${r.playerCount === 6 ? " active" : ""}" data-count="6">6人军争</button>
							<button class="diy-seg-btn${r.playerCount === 8 ? " active" : ""}" data-count="8">8人军争</button>
						</div>
					</div>
				`
				: r.mode === "two"
					? `
					<div class="diy-room-opt">
						<span>查看队友手牌</span>
						<div id="diy-room-viewhand" class="diy-switch${r.viewTeammateHand ? " on" : ""}"></div>
					</div>
				`
					: "";

		const waitingCount = r.seats.filter(s => s.type === "waiting").length;

		this.root.innerHTML = `
			<div class="diy-topbar">
				<div class="diy-topbar-left">
					<button id="diy-back-lobby" class="diy-btn">← 返回大厅</button>
					<span class="diy-page-title">${meta.roomTitle}</span>
					<span class="diy-room-subtitle">模式房间界面 | 房间号：${escHtml(r.roomCode)}</span>
				</div>
				<button id="diy-room-settings-btn" class="diy-btn">设置</button>
			</div>
			<div class="diy-room-layout">
				<div class="diy-room-left">
					<h3>${meta.roomTitle}</h3>
					<div class="diy-room-opt">
						<span>当前模式</span>
						<strong style="color:#f2cf7e;">${meta.title} · ${meta.subtitle}</strong>
					</div>
					${modeSpecificLeft}
					<div class="diy-room-notice">
						ⓘ 座次开局随机分配<br />
						保持原版随机座次与随机阵营规则，不可手动指定 1~${r.playerCount} 号位。
					</div>
					<div style="margin-top:auto;font-size:12px;color:#c2aa84;line-height:1.5;">
						纯净 DIY 将池已锁定：共 ${getDiyGenerals().length} 名 DIY 武将，不混入任何原版内置武将。
					</div>
				</div>
				<div class="diy-room-stage">
					<div class="diy-room-banner">${meta.roomTitle}</div>
					<div class="diy-seats-grid ${colsClass}">${seatsHtml}</div>
					<div class="diy-room-footer">
						<span id="diy-room-warn" style="margin-right:auto;color:#f5cf73;font-size:14px;">
							${waitingCount > 0 ? `还有 ${waitingCount} 个空位，请点击“一键添加人机”或邀请玩家` : "全员已就绪，可立即开始游戏"}
						</span>
						<button id="diy-btn-fill-ai" class="diy-btn">一键添加人机</button>
						<button id="diy-btn-add-agent" class="diy-btn">添加 AI 陪玩</button>
						<button id="diy-btn-invite" class="diy-btn">联机邀请</button>
						<button id="diy-btn-start" class="diy-btn diy-btn-gold">开始游戏</button>
					</div>
				</div>
			</div>
		`;

		this.root.querySelector("#diy-back-lobby")?.addEventListener("click", () => this.showLobby());
		this.root.querySelector("#diy-room-settings-btn")?.addEventListener("click", () => openSettingsModal());

		// 身份场 6人 / 8人 切换
		this.root.querySelectorAll<HTMLElement>(".diy-seg-btn").forEach(btn => {
			btn.addEventListener("click", () => {
				const cnt = Number(btn.dataset.count) === 8 ? 8 : 6;
				if (cnt !== this.currentRoom.playerCount) {
					this.currentRoom = createDefaultRoom("identity", { ...this.currentRoom, playerCount: cnt });
					this.showRoom(this.currentRoom);
				}
			});
		});

		// 2v2 查看队友手牌开关
		this.root.querySelector("#diy-room-viewhand")?.addEventListener("click", () => {
			this.currentRoom.viewTeammateHand = !this.currentRoom.viewTeammateHand;
			this.showRoom(this.currentRoom);
		});

		// 点击非房主座位循环切换：普通人机 -> AI 陪玩 -> 等待联机
		const cycle: SeatType[] = ["ai", "agent", "waiting"];
		this.root.querySelectorAll<HTMLElement>(".diy-seat-card.clickable").forEach(card => {
			card.addEventListener("click", () => {
				const idx = Number(card.dataset.seat);
				const seat = this.currentRoom.seats[idx];
				if (!seat || seat.type === "host") {
					return;
				}
				const nextType = cycle[(cycle.indexOf(seat.type) + 1) % cycle.length];
				seat.type = nextType;
				seat.name = nextType === "agent" ? "AI 陪玩 (Agent)" : nextType === "waiting" ? "等待联机 / 空位" : "普通人机";
				this.showRoom(this.currentRoom);
			});
		});

		// 一键添加人机
		this.root.querySelector("#diy-btn-fill-ai")?.addEventListener("click", () => {
			for (const seat of this.currentRoom.seats) {
				if (seat.type === "waiting") {
					seat.type = "ai";
					seat.name = "普通人机";
				}
			}
			this.showRoom(this.currentRoom);
		});

		// 添加 AI 陪玩
		this.root.querySelector("#diy-btn-add-agent")?.addEventListener("click", () => {
			const target = this.currentRoom.seats.find(s => s.type === "waiting") || this.currentRoom.seats.find(s => s.type === "ai");
			if (target) {
				target.type = "agent";
				target.name = "AI 陪玩 (Agent)";
				this.showRoom(this.currentRoom);
			}
		});

		// 联机邀请
		this.root.querySelector("#diy-btn-invite")?.addEventListener("click", () => {
			openOnlineInviteModal(this.currentRoom, () => {
				this.destroy();
				this.onEnterConnect();
			});
		});

		// 开始游戏
		this.root.querySelector("#diy-btn-start")?.addEventListener("click", () => {
			const stillWaiting = this.currentRoom.seats.filter(s => s.type === "waiting").length;
			if (stillWaiting > 0) {
				const warn = this.root.querySelector("#diy-room-warn") as HTMLElement;
				if (warn) {
					warn.textContent = `尚有 ${stillWaiting} 个等待联机空位！请先点“一键添加人机”或点击座位切换。`;
				}
				return;
			}
			saveRoomConfig(this.currentRoom);
			markActiveMatch(this.currentRoom);
			setPendingView("ingame");
			this.destroy();
			this.onStartMatch(this.currentRoom);
		});
	}
}

export function applyModeConfigsBeforeLaunch(room: RoomConfig): void {
	try {
		const meta = MODE_META[room.mode];
		const setModeCfg = (modeName: string, key: string, val: any) => {
			if (typeof game?.saveConfig === "function") {
				game.saveConfig(key, val, modeName);
			}
			if (lib?.config) {
				lib.config.mode_config ??= {};
				lib.config.mode_config[modeName] ??= {};
				lib.config.mode_config[modeName][key] = val;
			}
		};
		if (typeof game?.saveConfig === "function") {
			game.saveConfig("mode", meta.nonameMode);
			game.saveConfig("characters", []);
		}
		if (lib?.config) {
			lib.config.mode = meta.nonameMode;
			lib.config.characters = [];
		}
		if (room.mode === "two") {
			setModeCfg("versus", "versus_mode", "two");
		} else if (room.mode === "identity") {
			setModeCfg("identity", "identity_mode", "normal");
			setModeCfg("identity", "player_number", String(room.playerCount));
		} else if (room.mode === "doudizhu") {
			setModeCfg("doudizhu", "doudizhu_mode", "normal");
		} else if (room.mode === "single") {
			setModeCfg("single", "single_mode", "dianjiang");
		}
	} catch {}
}
