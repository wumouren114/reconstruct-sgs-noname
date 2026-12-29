import { lib, game, ui, get, _status } from "noname";
import {
	type RoomConfig,
	setPendingView,
	markActiveMatch,
	loadSettings,
	applyTableZoom,
	notifyAiCompanionChat,
} from "./state.ts";
import { openSettingsModal } from "./lobby_codex_room.ts";

type PropKind = "flower" | "egg" | "slipper";

const PROP_META: Record<PropKind, { icon: string; name: string; burst: string; freq: [number, number] }> = {
	flower: { icon: "🌸", name: "鲜花", burst: "🌸 花落盈袖", freq: [520, 780] },
	egg: { icon: "🥚", name: "鸡蛋", burst: "💥 啪！砸中！", freq: [220, 110] },
	slipper: { icon: "🩴", name: "拖鞋", burst: "💢 啪叽！", freq: [340, 160] },
};

function playPropSfx(kind: PropKind): void {
	try {
		const settings = loadSettings();
		if (settings.volume <= 0) {
			return;
		}
		const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
		if (!AudioCtx) {
			return;
		}
		const ctx = new AudioCtx();
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		const [f1, f2] = PROP_META[kind].freq;
		osc.type = kind === "flower" ? "sine" : "triangle";
		osc.frequency.setValueAtTime(f1, ctx.currentTime);
		osc.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime + 0.18);
		const vol = Math.min(0.22, (settings.volume / 100) * 0.2);
		gain.gain.setValueAtTime(vol, ctx.currentTime);
		gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
		osc.connect(gain);
		gain.connect(ctx.destination);
		osc.start();
		osc.stop(ctx.currentTime + 0.23);
		setTimeout(() => ctx.close().catch(() => {}), 350);
	} catch {}
}

function getPlayerCenter(p: Player | null | undefined): { x: number; y: number } {
	try {
		const el = (p as any)?.node?.avatar || (p as any);
		if (el && typeof el.getBoundingClientRect === "function") {
			const rect = el.getBoundingClientRect();
			if (rect.width > 0 && rect.height > 0) {
				return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
			}
		}
	} catch {}
	return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

function showSpeechBubble(speaker: Player | null | undefined, text: string): void {
	try {
		const pos = getPlayerCenter(speaker);
		const bubble = document.createElement("div");
		bubble.className = "diy-speech-bubble";
		const name = speaker?.name ? get.translation(speaker.name) : "玩家";
		bubble.textContent = `${name}：${text}`;
		bubble.style.left = `${Math.max(120, Math.min(window.innerWidth - 120, pos.x))}px`;
		bubble.style.top = `${Math.max(48, pos.y - 68)}px`;
		bubble.style.transform = "translateX(-50%)";
		document.documentElement.appendChild(bubble);
		setTimeout(() => bubble.remove(), 3400);
	} catch {}
}

function launchPropAnimation(fromPlayer: Player, toPlayer: Player, kind: PropKind): void {
	const meta = PROP_META[kind];
	const start = getPlayerCenter(fromPlayer);
	const rawEnd = getPlayerCenter(toPlayer);
	// 并发连发时加入轻微随机落点与弧高抖动，狂点更爽不重叠
	const jitterX = (Math.random() - 0.5) * 34;
	const jitterY = (Math.random() - 0.5) * 28;
	const end = { x: rawEnd.x + jitterX, y: rawEnd.y + jitterY };

	const proj = document.createElement("div");
	proj.className = "diy-prop-projectile";
	proj.textContent = meta.icon;
	document.documentElement.appendChild(proj);

	const duration = 480 + Math.random() * 110;
	const startTime = performance.now();
	const arcHeight = Math.max(85, Math.hypot(end.x - start.x, end.y - start.y) * (0.24 + Math.random() * 0.1));

	const step = (now: number) => {
		const t = Math.min(1, (now - startTime) / duration);
		const x = start.x + (end.x - start.x) * t;
		const y = start.y + (end.y - start.y) * t - 4 * arcHeight * t * (1 - t);
		const rot = t * (kind === "flower" ? 360 : 720);
		proj.style.transform = `translate(${x - 20}px, ${y - 20}px) rotate(${rot}deg) scale(${1 + 0.25 * Math.sin(t * Math.PI)})`;
		if (t < 1) {
			requestAnimationFrame(step);
		} else {
			proj.remove();
			playPropSfx(kind);
			const burst = document.createElement("div");
			burst.className = "diy-prop-burst";
			burst.textContent = meta.burst;
			burst.style.left = `${end.x}px`;
			burst.style.top = `${end.y}px`;
			document.documentElement.appendChild(burst);
			setTimeout(() => burst.remove(), 900);

			// 命中轻抖反馈
			try {
				const targetEl = toPlayer as unknown as HTMLElement;
				if (targetEl?.animate) {
					targetEl.animate(
						[
							{ transform: "translateX(0)" },
							{ transform: "translateX(-6px)" },
							{ transform: "translateX(6px)" },
							{ transform: "translateX(0)" },
						],
						{ duration: 220 }
					);
				}
			} catch {}
		}
	};
	requestAnimationFrame(step);
}

/**
 * 1. 开局 4 次免费刷牌（全局技能，在 gameDrawAfter 发完初始手牌后、第一回合开始前触发）
 */
function registerOpeningMulliganSkill(): void {
	if (lib.skill._diy_platform_mulligan) {
		return;
	}
	lib.skill._diy_platform_mulligan = {
		charlotte: true,
		forced: true,
		silent: true,
		trigger: {
			global: "gameDrawAfter",
		},
		filter() {
			return !_status._diyMulliganDone && Boolean(game.me && game.me.isIn() && game.me.countCards("h") > 0);
		},
		async content() {
			_status._diyMulliganDone = true;
			const me = game.me;
			if (!me || !me.isIn()) {
				return;
			}

			let remaining = 4;
			await new Promise<void>(resolve => {
				const existing = document.getElementById("diy-mulligan-bar");
				if (existing) {
					existing.remove();
				}
				const bar = document.createElement("div");
				bar.id = "diy-mulligan-bar";
				document.documentElement.appendChild(bar);

				const cleanup = () => {
					bar.remove();
					resolve();
				};

				const render = () => {
					bar.innerHTML = `
						<span style="letter-spacing:1px;">
							本场还可更换 <strong style="color:#f2cf7e;font-size:22px;">${remaining}</strong> 次手牌
						</span>
						<button id="diy-mulligan-swap" class="diy-btn diy-btn-gold">换牌</button>
						<button id="diy-mulligan-cancel" class="diy-btn">取消</button>
					`;
					bar.querySelector("#diy-mulligan-cancel")?.addEventListener("click", cleanup);
					bar.querySelector("#diy-mulligan-swap")?.addEventListener("click", async () => {
						if (remaining <= 0 || !me.isIn()) {
							cleanup();
							return;
						}
						remaining--;
						try {
							const hand = me.getCards("h").slice();
							const count = hand.length;
							if (count > 0) {
								const fresh = get.cards(count);
								await game.cardsGotoPile(hand, () => {
									const total = ui.cardPile.childNodes.length;
									return total > 0 ? ui.cardPile.childNodes[Math.floor(Math.random() * total)] : null;
								});
								me.directgain(fresh);
								game.log(me, "更换了初始手牌");
							}
						} catch {}
						if (remaining <= 0) {
							cleanup();
						} else {
							render();
						}
					});
				};
				render();
			});
		},
	};
	if (typeof game?.addGlobalSkill === "function") {
		game.addGlobalSkill("_diy_platform_mulligan");
	}
}

/**
 * 2. 右上角精简三项折叠菜单（退出返回房间 / 托管 / 设置）
 */
function mountTopRightMenu(): void {
	document.getElementById("diy-ingame-menu-wrap")?.remove();
	const wrap = document.createElement("div");
	wrap.id = "diy-ingame-menu-wrap";
	wrap.innerHTML = `
		<button id="diy-menu-toggle" class="diy-btn">☰ 菜单</button>
		<div id="diy-menu-dropdown" class="diy-menu-dropdown" style="display:none;">
			<button id="diy-menu-exit" class="diy-menu-item">🚪 退出至房间</button>
			<button id="diy-menu-auto" class="diy-menu-item">🤖 开启托管</button>
			<button id="diy-menu-settings" class="diy-menu-item">⚙ 设置</button>
		</div>
	`;
	document.documentElement.appendChild(wrap);

	const dropdown = wrap.querySelector("#diy-menu-dropdown") as HTMLElement;
	const autoBtn = wrap.querySelector("#diy-menu-auto") as HTMLElement;

	const syncAutoLabel = () => {
		autoBtn.textContent = _status.auto ? "🤖 取消托管" : "🤖 开启托管";
	};

	wrap.querySelector("#diy-menu-toggle")?.addEventListener("click", e => {
		e.stopPropagation();
		syncAutoLabel();
		dropdown.style.display = dropdown.style.display === "none" ? "flex" : "none";
	});

	document.addEventListener("click", () => {
		dropdown.style.display = "none";
	});

	// 退出：二次确认后直接返回当前模式房间（模块三），而非主大厅
	wrap.querySelector("#diy-menu-exit")?.addEventListener("click", () => {
		dropdown.style.display = "none";
		const modal = document.createElement("div");
		modal.className = "diy-modal-backdrop";
		modal.innerHTML = `
			<div class="diy-modal diy-modal-sm" style="max-width:440px;">
				<div class="diy-modal-header">
					<span>退出对局</span>
					<button class="diy-modal-close">×</button>
				</div>
				<div class="diy-modal-body">
					<div style="font-size:16px;line-height:1.6;">确认结束当前对局并返回本模式房间界面吗？</div>
					<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
						<button id="diy-exit-cancel" class="diy-btn">继续对局</button>
						<button id="diy-exit-confirm" class="diy-btn diy-btn-danger">确认返回房间</button>
					</div>
				</div>
			</div>
		`;
		const close = () => modal.remove();
		modal.querySelector(".diy-modal-close")?.addEventListener("click", close);
		modal.querySelector("#diy-exit-cancel")?.addEventListener("click", close);
		modal.querySelector("#diy-exit-confirm")?.addEventListener("click", () => {
			setPendingView("room");
			markActiveMatch(null);
			try {
				localStorage.removeItem(`${lib.configprefix}directstart`);
			} catch {}
			window.location.reload();
		});
		document.documentElement.appendChild(modal);
	});

	// 托管
	autoBtn?.addEventListener("click", () => {
		dropdown.style.display = "none";
		try {
			if (typeof ui?.click?.auto === "function") {
				ui.click.auto();
			} else {
				_status.auto = !_status.auto;
			}
		} catch {
			_status.auto = !_status.auto;
		}
		syncAutoLabel();
	});

	// 设置
	wrap.querySelector("#diy-menu-settings")?.addEventListener("click", () => {
		dropdown.style.display = "none";
		openSettingsModal();
	});
}

/**
 * 3 & 4. 左下角互动道具（鲜花/鸡蛋/拖鞋） + 全局 Enter 快捷键聊天
 */
function mountBottomLeftPropsAndChat(): void {
	document.getElementById("diy-ingame-bottom-left")?.remove();
	document.getElementById("diy-prop-panel")?.remove();
	document.getElementById("diy-chat-box")?.remove();

	const dock = document.createElement("div");
	dock.id = "diy-ingame-bottom-left";
	dock.innerHTML = `
		<button id="diy-btn-props" class="diy-round-icon-btn" title="互动道具（鲜花/鸡蛋/拖鞋）">🌸</button>
		<button id="diy-btn-chat" class="diy-round-icon-btn" title="聊天（快捷键 Enter）">💬</button>
	`;
	document.documentElement.appendChild(dock);

	// 互动道具面板
	let selectedTarget: Player | null = null;
	const propPanel = document.createElement("div");
	propPanel.id = "diy-prop-panel";
	propPanel.style.display = "none";
	document.documentElement.appendChild(propPanel);

	const openPropPanel = (presetTarget?: Player) => {
		chatBox.style.display = "none";
		const others = (game.players || []).filter((p: Player) => p !== game.me && p.isAlive?.());
		if (!others.length) {
			return;
		}
		selectedTarget = presetTarget && others.includes(presetTarget) ? presetTarget : others[0];
		const targetBtns = others
			.map((p: Player, idx: number) => {
				const label = get.translation(p.name) || `角色${idx + 1}`;
				const active = p === selectedTarget ? " diy-btn-gold" : "";
				return `<button class="diy-btn${active}" data-pidx="${idx}" style="padding:4px 10px;font-size:13px;">${label}</button>`;
			})
			.join("");

		propPanel.innerHTML = `
			<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
				<span style="font-size:14px;color:#e6cfa4;">选择目标（免费无限狂点连发）：</span>
				<button id="diy-prop-close" style="background:none;border:none;color:#f3d79b;cursor:pointer;font-size:18px;line-height:1;">×</button>
			</div>
			<div id="diy-prop-targets" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${targetBtns}</div>
			<div style="display:flex;gap:10px;">
				<button class="diy-btn" data-prop="flower">🌸 鲜花</button>
				<button class="diy-btn" data-prop="egg">🥚 鸡蛋</button>
				<button class="diy-btn" data-prop="slipper">🩴 拖鞋</button>
			</div>
		`;
		propPanel.style.display = "block";

		propPanel.querySelector("#diy-prop-close")?.addEventListener("click", () => {
			propPanel.style.display = "none";
		});

		propPanel.querySelectorAll<HTMLElement>("#diy-prop-targets button").forEach(btn => {
			btn.addEventListener("click", e => {
				e.stopPropagation();
				const idx = Number(btn.dataset.pidx);
				selectedTarget = others[idx] || others[0];
				propPanel.querySelectorAll("#diy-prop-targets button").forEach(b => b.classList.remove("diy-btn-gold"));
				btn.classList.add("diy-btn-gold");
			});
		});

		propPanel.querySelectorAll<HTMLElement>("button[data-prop]").forEach(btn => {
			btn.addEventListener("click", e => {
				e.stopPropagation();
				const kind = btn.dataset.prop as PropKind;
				if (kind && selectedTarget && game.me) {
					// 狂点连发：不关闭面板、不加单发动画锁
					launchPropAnimation(game.me, selectedTarget, kind);
				}
			});
		});
	};

	propPanel.addEventListener("click", e => e.stopPropagation());
	document.addEventListener("click", () => {
		if (propPanel.style.display === "block") {
			propPanel.style.display = "none";
		}
	});

	dock.querySelector("#diy-btn-props")?.addEventListener("click", e => {
		e.stopPropagation();
		if (propPanel.style.display === "block") {
			propPanel.style.display = "none";
		} else {
			openPropPanel();
		}
	});

	// 右键或双击牌桌上其他角色头像也可呼出道具栏（不干扰左键选目标出牌）
	document.addEventListener("contextmenu", e => {
		if (!document.body.classList.contains("diy-platform-ingame")) {
			return;
		}
		const targetNode = (e.target as HTMLElement)?.closest?.(".player") as any;
		if (targetNode && targetNode !== game.me && game.players?.includes(targetNode)) {
			e.preventDefault();
			openPropPanel(targetNode);
		}
	});

	// 全局聊天框（Enter 呼出 & 发送，Esc 收起）
	const chatBox = document.createElement("div");
	chatBox.id = "diy-chat-box";
	chatBox.style.display = "none";
	chatBox.innerHTML = `
		<div style="display:flex;align-items:center;justify-content:space-between;font-size:15px;color:#f2cf7e;">
			<span>牌桌聊天（Enter 发送 / Esc 收起）</span>
			<button id="diy-chat-close" style="background:none;border:none;color:#e6cfa4;cursor:pointer;font-size:18px;">×</button>
		</div>
		<div id="diy-chat-log" class="diy-chat-log"></div>
		<div class="diy-chat-input-row">
			<input id="diy-chat-input" type="text" placeholder="输入发言内容..." maxlength="120" />
			<button id="diy-chat-send" class="diy-btn diy-btn-gold" style="padding:6px 16px;font-size:15px;">发送</button>
		</div>
	`;
	document.documentElement.appendChild(chatBox);

	const chatLog = chatBox.querySelector("#diy-chat-log") as HTMLElement;
	const chatInput = chatBox.querySelector("#diy-chat-input") as HTMLInputElement;

	const appendChatLine = (sender: string, text: string, color = "#f6e7c8") => {
		const row = document.createElement("div");
		row.style.color = color;
		row.textContent = `${sender}：${text}`;
		chatLog.appendChild(row);
		chatLog.scrollTop = chatLog.scrollHeight;
	};

	const openChat = () => {
		propPanel.style.display = "none";
		chatBox.style.display = "flex";
		setTimeout(() => chatInput.focus(), 10);
	};

	const closeChat = () => {
		chatBox.style.display = "none";
		chatInput.blur();
	};

	const sendChat = async () => {
		const text = chatInput.value.trim();
		if (!text) {
			closeChat();
			return;
		}
		chatInput.value = "";
		const myName = game.me?.name ? get.translation(game.me.name) : "我";
		appendChatLine(myName, text, "#ffe7a8");
		showSpeechBubble(game.me, text);

		// 联机模式转发至房间公共聊天
		try {
			if (_status.connectMode && typeof (game as any).send === "function") {
				(game as any).send("chat", game.me?.playerid || "me", text);
			}
		} catch {}

		// 若场上有 AI 陪玩 (Agent) 座位，透传给陪玩 Agent 回调钩子并弹出回复气泡
		const agentPlayers = (game.players || []).filter((p: any) => p !== game.me && p.isAlive?.() && p._diyIsAgent);
		if (agentPlayers.length) {
			const res = await notifyAiCompanionChat(text, agentPlayers);
			if (res) {
				const spName = get.translation(res.speaker.name) || "AI陪玩";
				appendChatLine(`${spName} (AI陪玩)`, res.text, "#a8e6cf");
				showSpeechBubble(res.speaker, res.text);
			}
		}
	};

	dock.querySelector("#diy-btn-chat")?.addEventListener("click", e => {
		e.stopPropagation();
		if (chatBox.style.display === "flex") {
			closeChat();
		} else {
			openChat();
		}
	});
	chatBox.querySelector("#diy-chat-close")?.addEventListener("click", closeChat);
	chatBox.querySelector("#diy-chat-send")?.addEventListener("click", sendChat);

	// 全局 Enter / Esc 快捷键监听（仅安装一次）
	if (!(window as any)._diyChatKeyBound) {
		(window as any)._diyChatKeyBound = true;
		window.addEventListener("keydown", e => {
			if (!document.body.classList.contains("diy-platform-ingame")) {
				return;
			}
			// 正在选将界面或弹窗中时不劫持 Enter
			if (document.getElementById("diy-choose-overlay") || document.querySelector(".diy-modal-backdrop")) {
				return;
			}
			const box = document.getElementById("diy-chat-box");
			const input = document.getElementById("diy-chat-input") as HTMLInputElement | null;
			if (!box || !input) {
				return;
			}
			if (e.key === "Escape" && box.style.display === "flex") {
				e.preventDefault();
				closeChat();
				return;
			}
			if (e.key === "Enter") {
				if (document.activeElement === input) {
					e.preventDefault();
					void sendChat();
				} else if (!(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement)) {
					e.preventDefault();
					openChat();
				}
			}
		});
	}
}

const SUIT_GLYPH: Record<string, string> = {
	heart: "♥",
	diamond: "♦",
	spade: "♠",
	club: "♣",
};

function formatCardNumber(n: number | undefined): string {
	if (!n) {
		return "";
	}
	if (n === 1) {
		return "A";
	}
	if (n === 11) {
		return "J";
	}
	if (n === 12) {
		return "Q";
	}
	if (n === 13) {
		return "K";
	}
	return String(n);
}

function refreshAllJudgePills(): void {
	if (!document.body.classList.contains("diy-platform-ingame")) {
		return;
	}
	const players = game.players || [];
	for (let i = 0; i < players.length; i++) {
		const judgeNode = players[i]?.node?.judges as HTMLElement | undefined;
		if (!judgeNode) {
			continue;
		}
		const children = judgeNode.children;
		for (let j = 0; j < children.length; j++) {
			const card = children[j] as any;
			if (!card || !card.classList?.contains("card")) {
				continue;
			}
			const suit = get.suit(card) || card.suit || "";
			const num = formatCardNumber(get.number(card) || card.number);
			const isRed = suit === "heart" || suit === "diamond";
			const glyph = SUIT_GLYPH[suit] || "";
			const origName = get.translation(card.name) || card.name || "";
			const viewAs = card.viewAs;
			let label = origName;
			if (viewAs === "diy_xjyh_dezheng_trick") {
				label = `德·${origName}`;
			} else if (viewAs && viewAs !== card.name) {
				const vName = get.translation(viewAs) || viewAs;
				label = `${vName}(${origName})`;
			}
			const sig = `${glyph}${num}|${label}`;
			let pill = card.querySelector(":scope > .diy-judge-pill") as HTMLElement | null;
			if (!pill) {
				pill = document.createElement("span");
				pill.className = "diy-judge-pill";
				card.appendChild(pill);
			}
			if (pill.dataset.sig !== sig) {
				pill.dataset.sig = sig;
				pill.innerHTML = `<span class="${isRed ? "diy-judge-suit-red" : "diy-judge-suit-black"}">${glyph}${num}</span><span>${label}</span>`;
				card.title = `${glyph}${num} ${label}`;
			}
		}
	}
}

function refreshSeatBadges(): void {
	if (!document.body.classList.contains("diy-platform-ingame")) {
		return;
	}
	const allPlayers: Player[] = [...(game.players || []), ...(game.dead || [])];
	if (!allPlayers.length) {
		return;
	}
	const starter: Player | undefined = (_status as any).firstAct || (_status as any).firstAct2 || game.zhu || game.players?.[0];
	const ordered: Player[] = [];
	if (starter) {
		let cur: Player | undefined = starter;
		const limit = allPlayers.length + 2;
		for (let step = 0; step < limit && cur && !ordered.includes(cur); step++) {
			ordered.push(cur);
			cur = (cur as any).next;
		}
	}
	for (const p of allPlayers) {
		if (!ordered.includes(p)) {
			ordered.push(p);
		}
	}
	for (let i = 0; i < ordered.length; i++) {
		const p = ordered[i] as any;
		if (!p || typeof p.querySelector !== "function") {
			continue;
		}
		const seatText = `${i + 1}号`;
		let badge = p.querySelector(":scope > .diy-seat-badge") as HTMLElement | null;
		if (!badge) {
			badge = document.createElement("span");
			badge.className = "diy-seat-badge";
			p.appendChild(badge);
		}
		if (badge.textContent !== seatText) {
			badge.textContent = seatText;
		}
	}
}

function refreshHandcardLayout(): void {
	if (!document.body.classList.contains("diy-platform-ingame")) {
		return;
	}
	const meWrap = document.getElementById("me") as HTMLElement | null;
	const heroEl = document.querySelector('#arena > .player[data-position="0"]') as HTMLElement | null;
	const handContainer =
		(document.querySelector("#me #handcards1 > div") as HTMLElement | null) ||
		(document.querySelector("#me .handcards") as HTMLElement | null);
	if (!meWrap || !heroEl || !handContainer) {
		return;
	}
	const heroRect = heroEl.getBoundingClientRect();
	const meRect = meWrap.getBoundingClientRect();
	if (heroRect.width <= 0) {
		return;
	}
	// 严格保证手牌区右侧距离右下角自己武将牌左侧至少保留 24px 安全间隙
	const maxHandWidth = Math.max(220, Math.floor(heroRect.left - meRect.left - 24));
	meWrap.style.maxWidth = `${maxHandWidth}px`;
	meWrap.style.width = `${maxHandWidth}px`;
	const hc1 = document.getElementById("handcards1") as HTMLElement | null;
	if (hc1) {
		hc1.style.maxWidth = `${maxHandWidth}px`;
		hc1.style.width = `${maxHandWidth}px`;
	}

	const cards = Array.from(handContainer.children).filter(
		el => el.classList.contains("card") && !el.classList.contains("removing")
	) as HTMLElement[];
	const n = cards.length;
	if (n === 0) {
		handContainer.classList.remove("diy-hand-collapsed");
		return;
	}

	const cardW = cards[0].offsetWidth || 105;
	const gap = 8;
	const flatWidth = n * cardW + Math.max(0, n - 1) * gap;
	const minNameVisible = Math.max(38, Math.round(cardW * 0.36));

	if (n === 1 || flatWidth <= maxHandWidth) {
		handContainer.classList.remove("diy-hand-collapsed");
		handContainer.style.width = `${Math.max(flatWidth, maxHandWidth)}px`;
		if (hc1) {
			hc1.classList.remove("diy-hand-scrollable");
		}
		for (let i = 0; i < n; i++) {
			const c = cards[i];
			const isSelected = c.classList.contains("selected");
			const x = i * (cardW + gap);
			c.style.position = "absolute";
			c.style.left = "0px";
			c.style.marginLeft = "0px";
			c.style.transform = isSelected ? `translate3d(${x}px, -22px, 0)` : `translate3d(${x}px, 0, 0)`;
			c.style.zIndex = isSelected ? "60" : String(i + 1);
		}
		return;
	}

	// 自动重叠折叠：保留每张牌左侧竖排牌名条（minNameVisible >= 38px）不被遮挡
	handContainer.classList.add("diy-hand-collapsed");
	const step = Math.max(minNameVisible, Math.floor((maxHandWidth - cardW) / (n - 1)));
	const selectedIdx = cards.findIndex(c => c.classList.contains("selected"));
	const nudge = selectedIdx >= 0 ? Math.min(26, Math.max(16, Math.round(cardW * 0.22))) : 0;

	for (let i = 0; i < n; i++) {
		const c = cards[i];
		const isSelected = c.classList.contains("selected");
		const x = i * step + (selectedIdx >= 0 && i > selectedIdx ? nudge : 0);
		c.style.position = "absolute";
		c.style.left = "0px";
		c.style.marginLeft = "0px";
		c.style.transform = isSelected ? `translate3d(${x}px, -22px, 0)` : `translate3d(${x}px, 0, 0)`;
		c.style.zIndex = isSelected ? "60" : String(i + 1);
	}

	const totalW = cardW + (n - 1) * step + nudge + 8;
	handContainer.style.width = `${Math.max(totalW, maxHandWidth)}px`;
	if (hc1) {
		hc1.classList.toggle("diy-hand-scrollable", totalW > maxHandWidth + 2);
	}
}

function mountHandcardCollapseEnhancer(): void {
	if ((window as any)._diyHandCollapseInstalled) {
		return;
	}
	(window as any)._diyHandCollapseInstalled = true;

	// 劫持无名杀原生 ui.updatehl，每次手牌增减/选中后立即重算安全防遮挡折叠布局
	const origUpdatehl = (ui as any).updatehl;
	if (typeof origUpdatehl === "function") {
		(ui as any).updatehl = function (...args: any[]) {
			const ret = origUpdatehl.apply(this, args);
			requestAnimationFrame(refreshHandcardLayout);
			return ret;
		};
	}

	window.addEventListener("resize", () => requestAnimationFrame(refreshHandcardLayout));
	document.addEventListener(
		"click",
		e => {
			const target = e.target as HTMLElement | null;
			if (target?.closest("#me")) {
				setTimeout(refreshHandcardLayout, 20);
			}
		},
		true
	);
	// 极端手牌数时支持鼠标滚轮横向丝滑滚动
	document.addEventListener(
		"wheel",
		e => {
			const hc1 = document.getElementById("handcards1") as HTMLElement | null;
			if (!hc1 || !hc1.classList.contains("diy-hand-scrollable")) {
				return;
			}
			const target = e.target as HTMLElement | null;
			if (target?.closest("#me")) {
				e.preventDefault();
				hc1.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX;
			}
		},
		{ passive: false }
	);
}

function mountJudgeZoneEnhancer(): void {
	if ((window as any)._diyJudgeTimer) {
		return;
	}
	const tick = () => {
		refreshAllJudgePills();
		refreshSeatBadges();
		refreshHandcardLayout();
	};
	(window as any)._diyJudgeTimer = setInterval(tick, 350);
	tick();
}

export function installInGamePlatformUI(_room: RoomConfig): void {
	document.body.classList.add("diy-platform-ingame");
	applyTableZoom();
	setTimeout(() => applyTableZoom(), 500);
	registerOpeningMulliganSkill();
	mountTopRightMenu();
	mountBottomLeftPropsAndChat();
	mountHandcardCollapseEnhancer();
	mountJudgeZoneEnhancer();
}
