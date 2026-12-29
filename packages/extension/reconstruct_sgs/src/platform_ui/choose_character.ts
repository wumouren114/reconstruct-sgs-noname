import { lib, game, ui, get, _status } from "noname";
import {
	GROUP_META,
	type RoomConfig,
	type DiyGeneralInfo,
	getDiyGenerals,
	getDiyGeneralById,
	getDiyPackSummaries,
	getAllDiyIds,
	pickBestPartner,
	pickBestPair,
	pickWeightedDizhu,
	pickWeightedLord,
} from "./state.ts";

function escHtml(s: string): string {
	return String(s)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function shuffle<T>(arr: T[]): T[] {
	const copy = arr.slice();
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

function tagAgentSeats(room: RoomConfig): void {
	try {
		const aiPlayers = game.players.filter((p: Player) => p !== game.me);
		const nonHostSeats = room.seats.filter(s => s.type !== "host");
		for (let i = 0; i < aiPlayers.length; i++) {
			const seat = nonHostSeats[i];
			(aiPlayers[i] as any)._diyIsAgent = seat?.type === "agent";
			if (seat?.type === "agent") {
				aiPlayers[i].nickname = "AI陪玩";
			}
		}
	} catch {}
}

function renderSkillPreviewHtml(g: DiyGeneralInfo | undefined): string {
	if (!g) {
		return `<div style="color:#7a5c38;font-size:16px;padding:12px 0;">点击左侧任意武将头像预览技能详情</div>`;
	}
	const gm = GROUP_META[g.group] || GROUP_META.qun;
	return `
		<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;">
			<strong style="font-size:24px;color:#2c1a0a;">${escHtml(g.name)}</strong>
			<span style="padding:3px 12px;border-radius:14px;background:${gm.bg};color:${gm.color};font-size:15px;font-weight:700;">${gm.label} · ${escHtml(g.hpText)}血</span>
		</div>
		${g.title ? `<div style="font-size:14px;color:#7a5c38;margin-bottom:10px;flex-shrink:0;">称号：${escHtml(g.title)}（${escHtml(g.packName)}）</div>` : ""}
		<div class="diy-choose-preview-scroll">
			${g.skillDetails
				.map(
					sk => `
					<div class="diy-skill-box">
						<div class="diy-skill-title">【${escHtml(sk.name)}】</div>
						<div class="diy-skill-desc">${escHtml(sk.desc)}</div>
					</div>
				`
				)
				.join("")}
		</div>
	`;
}

interface ChooseOverlayOptions {
	title: string;
	seatSummary: string;
	mode: "pool10" | "pointpick";
	poolIds: string[];
	teammatePoolIds?: string[]; // 2v2 AI 队友将框
	lordInfoHtml?: string; // 身份场主公已选公示卡
	timeoutSec?: number;
}

interface ChooseOverlayResult {
	myPick: string;
	teammatePick?: string;
}

/**
 * 渲染国风定制选将弹窗（支持 10 选 1 + 2v2 队友推荐联动 + 身份场点将）
 */
function showCustomChooseOverlay(opts: ChooseOverlayOptions): Promise<ChooseOverlayResult> {
	markGameLoadedSafely();
	return new Promise(resolve => {
		const existing = document.getElementById("diy-choose-overlay");
		if (existing) {
			existing.remove();
		}

		const timeoutSec = opts.timeoutSec ?? 30;
		let remainingSec = timeoutSec;
		let selectedId: string | null = opts.poolIds[0] || null;
		let recommendedTmId: string | null = null;
		let myLocked = false;
		let finished = false;
		let activePack = "all";
		let searchQuery = "";
		let mainTimer: ReturnType<typeof setInterval> | null = null;
		let tmWaitTimer: ReturnType<typeof setInterval> | null = null;

		const overlay = document.createElement("div");
		overlay.id = "diy-choose-overlay";
		document.documentElement.appendChild(overlay);

		const finishAll = (myPick: string, tmPick?: string) => {
			if (finished) {
				return;
			}
			finished = true;
			if (mainTimer) {
				clearInterval(mainTimer);
			}
			if (tmWaitTimer) {
				clearInterval(tmWaitTimer);
			}
			overlay.remove();
			resolve({ myPick, teammatePick: tmPick });
		};

		const packs = getDiyPackSummaries();
		const hasTeammate = Array.isArray(opts.teammatePoolIds) && opts.teammatePoolIds.length > 0;

		const gridClass = opts.mode === "pointpick" ? "diy-choose-grid-pointpick" : "diy-choose-grid-10";

		overlay.innerHTML = `
			<div class="diy-choose-header">
				<div style="display:flex;align-items:center;gap:16px;">
					<span style="font-size:clamp(22px,1.5vw,28px);font-weight:700;color:#f2cf7e;letter-spacing:2px;">${escHtml(opts.title)}</span>
					<span id="diy-choose-status" style="font-size:clamp(15px,1vw,18px);color:#e6cfa4;">请选择出战武将（剩余 ${remainingSec}s）</span>
				</div>
				<div style="font-size:clamp(15px,1vw,18px);color:#fae6bd;background:rgba(201,151,70,0.22);border:1px solid rgba(201,151,70,0.5);padding:6px 14px;border-radius:6px;">
					${escHtml(opts.seatSummary)}
				</div>
			</div>
			<div class="diy-choose-main">
				<div class="diy-choose-pool">
					${
						opts.mode === "pointpick"
							? `
							<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;flex-wrap:wrap;flex-shrink:0;">
								<div id="diy-pp-tabs" style="display:flex;gap:8px;flex-wrap:wrap;">
									<button class="diy-btn diy-btn-gold" data-pack="all" style="padding:6px 14px;font-size:15px;">全部 (${opts.poolIds.length})</button>
									${packs
										.map(
											p =>
												`<button class="diy-btn" data-pack="${escHtml(p.key)}" style="padding:6px 14px;font-size:15px;">${escHtml(p.name)}</button>`
										)
										.join("")}
								</div>
								<div class="diy-search-box" style="width:clamp(220px,18vw,320px);height:42px;">
									<input id="diy-pp-search" type="text" placeholder="搜索武将/技能..." />
								</div>
							</div>
						`
							: ""
					}
					<div id="diy-choose-cards" class="${gridClass}"></div>
				</div>
				<div class="diy-choose-side">
					${opts.lordInfoHtml ? opts.lordInfoHtml : ""}
					<div id="diy-choose-preview" class="diy-choose-preview"></div>
					${
						hasTeammate
							? `
							<div class="diy-teammate-box">
								<div style="display:flex;align-items:center;justify-content:space-between;">
									<strong style="color:#f2cf7e;font-size:17px;">AI 队友候选将框</strong>
									<span id="diy-tm-hint" style="font-size:14px;color:#e6cfa4;">可点击头像推荐</span>
								</div>
								<div id="diy-tm-grid" class="diy-teammate-grid"></div>
							</div>
						`
							: ""
					}
				</div>
			</div>
			<div class="diy-choose-footer">
				<div class="diy-choose-footer-left">
					<div class="diy-timer-bar-wrap">
						<div id="diy-timer-fill" class="diy-timer-bar-fill" style="width:100%;"></div>
					</div>
					<span id="diy-choose-tip" style="font-size:clamp(16px,1vw,18px);color:#e6cfa4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
						${hasTeammate ? "提示：可先点选右侧队友将框推荐搭配；确认后若 5 秒无推荐，AI 队友将按协同权重自动择优锁定。" : "提示：点击武将头像预览技能，点击右侧“确认选将”锁定出战。"}
					</span>
				</div>
				<button id="diy-confirm-pick-btn" class="diy-btn diy-btn-gold">确认选将</button>
			</div>
		`;

		const cardsContainer = overlay.querySelector("#diy-choose-cards") as HTMLElement;
		const previewContainer = overlay.querySelector("#diy-choose-preview") as HTMLElement;
		const statusEl = overlay.querySelector("#diy-choose-status") as HTMLElement;
		const timerFill = overlay.querySelector("#diy-timer-fill") as HTMLElement;
		const confirmBtn = overlay.querySelector("#diy-confirm-pick-btn") as HTMLButtonElement;
		const tmGrid = overlay.querySelector("#diy-tm-grid") as HTMLElement | null;
		const tmHint = overlay.querySelector("#diy-tm-hint") as HTMLElement | null;

		const renderPreview = (id: string | null) => {
			previewContainer.innerHTML = renderSkillPreviewHtml(id ? getDiyGeneralById(id) : undefined);
		};

		const renderPoolCards = () => {
			const q = searchQuery.trim().toLowerCase();
			const visibleIds = opts.poolIds.filter(id => {
				const g = getDiyGeneralById(id);
				if (!g) {
					return false;
				}
				if (opts.mode === "pointpick" && activePack !== "all" && g.packKey !== activePack) {
					return false;
				}
				if (q) {
					const hit =
						g.name.toLowerCase().includes(q) ||
						g.packName.toLowerCase().includes(q) ||
						g.skillDetails.some(sk => sk.name.toLowerCase().includes(q) || sk.desc.toLowerCase().includes(q));
					if (!hit) {
						return false;
					}
				}
				return true;
			});

			cardsContainer.innerHTML = visibleIds
				.map(id => {
					const g = getDiyGeneralById(id);
					if (!g) {
						return "";
					}
					const gm = GROUP_META[g.group] || GROUP_META.qun;
					// 选将卡片仅展示：头像、名称、势力标志（无稀有度、无会员锁框），自然竖版比例
					return `
						<div class="diy-general-card${selectedId === id ? " selected" : ""}" data-gid="${escHtml(id)}" style="border-color:${gm.border};">
							<img src="${escHtml(g.portraitUrl)}" alt="${escHtml(g.name)}" />
							<div class="diy-general-group" style="background:${gm.bg};color:${gm.color};">${gm.label}</div>
							<div class="diy-general-namebar">${escHtml(g.name)}</div>
						</div>
					`;
				})
				.join("");

			cardsContainer.querySelectorAll<HTMLElement>(".diy-general-card").forEach(card => {
				card.addEventListener("click", () => {
					if (myLocked) {
						return;
					}
					const gid = card.dataset.gid || null;
					selectedId = gid;
					cardsContainer.querySelectorAll(".diy-general-card").forEach(c => c.classList.remove("selected"));
					card.classList.add("selected");
					renderPreview(selectedId);
				});
			});
		};

		const renderTeammateCards = () => {
			if (!tmGrid || !opts.teammatePoolIds) {
				return;
			}
			tmGrid.innerHTML = opts.teammatePoolIds
				.map(id => {
					const g = getDiyGeneralById(id);
					if (!g) {
						return "";
					}
					const gm = GROUP_META[g.group] || GROUP_META.qun;
					const isRec = recommendedTmId === id;
					return `
						<div class="diy-tm-card${isRec ? " recommended" : ""}" data-tmid="${escHtml(id)}" style="border-color:${gm.border};">
							<img src="${escHtml(g.portraitUrl)}" alt="${escHtml(g.name)}" />
							<div class="diy-general-group" style="width:22px;height:22px;font-size:11px;top:4px;left:4px;background:${gm.bg};color:${gm.color};">${gm.label}</div>
							${isRec ? `<span class="diy-tm-tag">已推荐</span>` : ""}
							<div class="diy-general-namebar" style="font-size:13px;padding:3px 4px;">${escHtml(g.name)}</div>
						</div>
					`;
				})
				.join("");

			tmGrid.querySelectorAll<HTMLElement>(".diy-tm-card").forEach(card => {
				card.addEventListener("click", () => {
					const tid = card.dataset.tmid || null;
					if (!tid) {
						return;
					}
					recommendedTmId = tid;
					renderTeammateCards();
					renderPreview(tid);
					if (tmHint) {
						const g = getDiyGeneralById(tid);
						tmHint.textContent = `已推荐：${g?.name || tid}`;
					}
					// 如果玩家已经确认了自己的武将，正处于 5 秒等待推荐期，立即让 AI 队友锁定该推荐武将
					if (myLocked && selectedId) {
						finishAll(selectedId, recommendedTmId);
					}
				});
			});
		};

		const lockMySelection = () => {
			if (myLocked) {
				return;
			}
			myLocked = true;
			const finalMy = selectedId || opts.poolIds[Math.floor(Math.random() * opts.poolIds.length)] || getAllDiyIds()[0];
			selectedId = finalMy;
			confirmBtn.disabled = true;
			confirmBtn.textContent = "已锁定";

			if (mainTimer) {
				clearInterval(mainTimer);
				mainTimer = null;
			}

			if (!hasTeammate || !opts.teammatePoolIds?.length) {
				finishAll(finalMy);
				return;
			}

			// 2v2 AI 队友联动：若已推荐则直接采纳；否则等待 5 秒让玩家可补充推荐，超时自动按 ai_tactics.ts 权重择优锁定
			if (recommendedTmId && opts.teammatePoolIds.includes(recommendedTmId)) {
				finishAll(finalMy, recommendedTmId);
				return;
			}

			let waitSec = 5;
			statusEl.textContent = `您已锁定【${getDiyGeneralById(finalMy)?.name || finalMy}】，AI 队友将在 ${waitSec}s 后自动择优（点击右侧可立即推荐）`;
			if (tmHint) {
				tmHint.textContent = `${waitSec}s 后自动择优`;
			}
			tmWaitTimer = setInterval(() => {
				waitSec--;
				if (waitSec <= 0) {
					const autoPick = pickBestPartner(opts.teammatePoolIds!, finalMy);
					finishAll(finalMy, autoPick);
				} else {
					statusEl.textContent = `您已锁定【${getDiyGeneralById(finalMy)?.name || finalMy}】，AI 队友将在 ${waitSec}s 后自动择优（点击右侧可立即推荐）`;
					if (tmHint) {
						tmHint.textContent = `${waitSec}s 后自动择优`;
					}
				}
			}, 1000);
		};

		confirmBtn?.addEventListener("click", lockMySelection);

		// 点将模式分包与搜索
		if (opts.mode === "pointpick") {
			overlay.querySelectorAll<HTMLElement>("#diy-pp-tabs button").forEach(btn => {
				btn.addEventListener("click", () => {
					activePack = btn.dataset.pack || "all";
					overlay.querySelectorAll("#diy-pp-tabs button").forEach(b => b.classList.remove("diy-btn-gold"));
					btn.classList.add("diy-btn-gold");
					renderPoolCards();
				});
			});
			const searchInput = overlay.querySelector("#diy-pp-search") as HTMLInputElement | null;
			searchInput?.addEventListener("input", () => {
				searchQuery = searchInput.value;
				renderPoolCards();
			});
		}

		renderPoolCards();
		renderTeammateCards();
		renderPreview(selectedId);

		mainTimer = setInterval(() => {
			remainingSec--;
			const pct = Math.max(0, (remainingSec / timeoutSec) * 100);
			if (timerFill) {
				timerFill.style.width = `${pct}%`;
			}
			if (statusEl && !myLocked) {
				statusEl.textContent = `请选择出战武将（剩余 ${remainingSec}s）`;
			}
			if (remainingSec <= 0) {
				lockMySelection();
			}
		}, 1000);
	});
}

function markGameLoadedSafely(): void {
	try {
		clearTimeout((window as any).resetGameTimeout);
		if (typeof lib?.init?.onfree === "function") {
			lib.init.onfree();
		}
	} catch {}
}

/**
 * 接管 4 个模式的选将流程（严格使用纯净 DIY 将池与智能配阵）
 */
export function installCustomChooseCharacterHooks(room: RoomConfig): void {
	const mode = lib.config.mode;

	// ========== 1. 2v2 模式 (versus -> two) ==========
	if (mode === "versus" && room.mode === "two") {
		(game as any).chooseCharacterTwo = () => {
			const next = game.createEvent("chooseCharacter");
			next.showConfig = true;
			next.setContent(async () => {
				ui.arena.classList.add("choose-character");
				// 严格标准三国杀 2v2（欢乐成双）规则：1 号位与 4 号位同队（索引 0 & 3），2 号位与 3 号位同队（索引 1 & 2）
				const firstAct = game.players[Math.floor(Math.random() * game.players.length)];
				_status.firstAct = firstAct;
				const seatOrder: Player[] = [firstAct, firstAct.next, firstAct.next.next, firstAct.next.next.next];
				seatOrder[0].side = true;
				seatOrder[3].side = true;
				seatOrder[1].side = false;
				seatOrder[2].side = false;

				const seatMap = new Map<Player, number>();
				for (let i = 0; i < seatOrder.length; i++) {
					const cur = seatOrder[i];
					seatMap.set(cur, i + 1);
					cur.node.name.innerHTML = get.verticalStr(`${get.cnNumber(i + 1, true)}号位`);
				}
				for (const p of game.players) {
					p.node.identity.firstChild.innerHTML = p.side === game.me.side ? "友" : "敌";
					p.node.identity.dataset.color = `${p.side}zhu`;
				}

				tagAgentSeats(room);
				const mySeat = seatMap.get(game.me) || 1;
				const teammate = game.players.find((p: Player) => p !== game.me && p.side === game.me.side)!;
				const tmSeat = seatMap.get(teammate) || 3;
				const enemies = game.players.filter((p: Player) => p.side !== game.me.side);

				const shuffled = shuffle(getAllDiyIds());
				const myPool = shuffled.slice(0, 10);
				const tmPool = shuffled.slice(10, 16);
				const restPool = shuffled.slice(16);

				const picked = await showCustomChooseOverlay({
					title: "2v2 · 十选一选将",
					seatSummary: `你在 ${mySeat}号位 · 队友 ${tmSeat}号位（座次随机）`,
					mode: "pool10",
					poolIds: myPool,
					teammatePoolIds: tmPool,
					timeoutSec: 30,
				});

				const myId = picked.myPick;
				const tmId = picked.teammatePick || pickBestPartner(tmPool, myId);
				const [e1Id, e2Id] = pickBestPair(restPool);

				game.me.init(myId);
				teammate.init(tmId);
				if (enemies[0]) {
					enemies[0].init(e1Id);
				}
				if (enemies[1]) {
					enemies[1].init(e2Id);
				}

				_status.characterlist = getAllDiyIds().filter(id => ![myId, tmId, e1Id, e2Id].includes(id));
				if (room.viewTeammateHand) {
					game.addGlobalSkill("versus_viewHandcard");
				}
				for (const p of game.players) {
					p.node.name.dataset.nature = get.groupnature(p.group);
				}
				setTimeout(() => ui.arena.classList.remove("choose-character"), 300);
			});
			return next;
		};
		return;
	}

	// ========== 2. 斗地主模式 (doudizhu) ==========
	if (mode === "doudizhu" && room.mode === "doudizhu") {
		(game as any).chooseCharacter = () => {
			const next = game.createEvent("chooseCharacter");
			next.showConfig = true;
			next.setContent(async () => {
				ui.arena.classList.add("choose-character");
				tagAgentSeats(room);

				const zhuIdx = Math.floor(Math.random() * game.players.length);
				game.zhu = game.players[zhuIdx];
				for (let i = 0; i < game.players.length; i++) {
					const p = game.players[i];
					p.identity = p === game.zhu ? "zhu" : "fan";
					p.setIdentity();
					p.showIdentity();
				}

				const myRole = game.me === game.zhu ? "地主（先手 +1血）" : "农民（双人联手）";
				const shuffled = shuffle(getAllDiyIds());
				const myPool = shuffled.slice(0, 10);
				const restPool = shuffled.slice(10);

				const picked = await showCustomChooseOverlay({
					title: "斗地主 · 十选一选将",
					seatSummary: `你的身份：${myRole}`,
					mode: "pool10",
					poolIds: myPool,
					timeoutSec: 30,
				});

				const myId = picked.myPick;
				game.me.init(myId);

				const used = new Set<string>([myId]);
				const remaining = () => restPool.filter(id => !used.has(id));
				const aiOthers = game.players.filter((p: Player) => p !== game.me);

				if (game.me === game.zhu) {
					// 两个 AI 农民按配对权重选将
					const [f1, f2] = pickBestPair(remaining());
					if (aiOthers[0]) {
						aiOthers[0].init(f1);
						used.add(f1);
					}
					if (aiOthers[1]) {
						aiOthers[1].init(f2);
						used.add(f2);
					}
				} else {
					const aiZhu = aiOthers.find((p: Player) => p === game.zhu);
					const aiFan = aiOthers.find((p: Player) => p !== game.zhu);
					if (aiZhu) {
						const dzId = pickWeightedDizhu(remaining());
						aiZhu.init(dzId);
						used.add(dzId);
					}
					if (aiFan) {
						const fnId = pickBestPartner(remaining(), myId);
						aiFan.init(fnId);
						used.add(fnId);
					}
				}

				if (game.zhu && !game.zhu.isInitFilter("noZhuHp")) {
					game.zhu.maxHp++;
					game.zhu.hp++;
					game.zhu.update();
				}
				for (const p of game.players) {
					p.node.name.dataset.nature = get.groupnature(p.group);
				}
				_status.characterlist = getAllDiyIds().filter(id => !used.has(id));
				setTimeout(() => ui.arena.classList.remove("choose-character"), 300);
			});
			return next;
		};
		return;
	}

	// ========== 3. 单挑模式 (single -> dianjiang) ==========
	if (mode === "single" && room.mode === "single") {
		const singleChooseImpl = () => {
			const next = game.createEvent("chooseCharacter");
			next.showConfig = true;
			next.setContent(async () => {
				ui.arena.classList.add("choose-character");
				tagAgentSeats(room);

				const zhuIdx = Math.random() < 0.5 ? 0 : 1;
				game.players[zhuIdx].identity = "zhu";
				game.players[1 - zhuIdx].identity = "fan";
				game.zhu = game.players[zhuIdx];
				game.fan = game.players[1 - zhuIdx];
				game.players[0].enemy = game.players[1];
				game.players[1].enemy = game.players[0];
				for (const p of game.players) {
					p.showIdentity();
				}

				const singleIds = getAllDiyIds().filter(id => id !== "diy_swyl_shen_zhangjiao");

				const picked = await showCustomChooseOverlay({
					title: "单挑 · 自由点将（已禁用神张角）",
					seatSummary: game.me.identity === "zhu" ? "随机座次：先手" : "随机座次：后手",
					mode: "pointpick",
					poolIds: singleIds,
					timeoutSec: 30,
				});

				const myId = picked.myPick;
				const enemyPool = singleIds.filter(id => id !== myId);
				const enemyId = pickWeightedDizhu(enemyPool) || enemyPool[0];
				game.me.init(myId);
				game.me.next.init(enemyId);

				for (const p of game.players) {
					p.node.name.dataset.nature = get.groupnature(p.group);
				}
				_status.characterlist = singleIds.filter(id => id !== myId && id !== enemyId);
				setTimeout(() => ui.arena.classList.remove("choose-character"), 300);
			});
			return next;
		};
		(game as any).chooseCharacter = singleChooseImpl;
		(game as any).chooseCharacterDianjiang = singleChooseImpl;
		return;
	}

	// ========== 4. 身份场模式 (identity: 6人 / 8人军争) ==========
	if (mode === "identity" && room.mode === "identity") {
		(game as any).chooseCharacter = () => {
			const next = game.createEvent("chooseCharacter");
			next.showConfig = true;
			next.setContent(async () => {
				ui.arena.classList.add("choose-character");
				tagAgentSeats(room);

				// 1. 先抽身份并确认全场座次（以主公为 1 号位，顺时针编号 1~N）
				const idList: string[] = shuffle(get.identityList(game.players.length));
				for (let i = 0; i < game.players.length; i++) {
					const p = game.players[i];
					p.identity = idList[i];
					p.setIdentity(p.identity === "zhu" ? "zhu" : "cai");
					if (p.identity === "zhu") {
						game.zhu = p;
						p.isZhu = true;
						p.showIdentity();
					}
				}
				game.me.setIdentity(game.me.identity);

				const seatMap = new Map<Player, number>();
				let cur: Player | undefined = game.zhu || game.players[0];
				for (let s = 1; s <= game.players.length && cur && !seatMap.has(cur); s++) {
					seatMap.set(cur, s);
					cur = (cur as any).next;
				}
				const mySeatNum = seatMap.get(game.me) ?? 1;

				const roleLabelMap: Record<string, string> = {
					zhu: "主公（+1体力上限）",
					zhong: "忠臣",
					fan: "反贼",
					nei: "内奸",
				};

				const allIds = getAllDiyIds();
				const used = new Set<string>();
				let lordInfoHtml: string | undefined;

				// 2. 主公先选将：身份局主公禁用神张角；若主公是 AI，则先选定主公将并向全员公示，再开始其余角色选将
				const lordPool = allIds.filter(id => id !== "diy_swyl_shen_zhangjiao");
				if (game.me !== game.zhu && game.zhu) {
					const lordId = pickWeightedLord(lordPool);
					if (lordId) {
						game.zhu.init(lordId);
						used.add(lordId);
						const lordInfo = getDiyGeneralById(lordId);
						if (lordInfo) {
							const gm = GROUP_META[lordInfo.group] || GROUP_META.qun;
							const skillNames = lordInfo.skillDetails.map(s => `【${escHtml(s.name)}】`).join(" ");
							lordInfoHtml = `
								<div class="diy-lord-banner">
									<img src="${escHtml(lordInfo.portraitUrl)}" alt="${escHtml(lordInfo.name)}" />
									<div style="display:flex;flex-direction:column;gap:4px;min-width:0;">
										<div style="font-size:13px;color:#f2cf7e;font-weight:700;">1号位主公已选定</div>
										<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
											<strong style="font-size:20px;color:#fff7e2;">${escHtml(lordInfo.name)}</strong>
											<span style="padding:1px 8px;border-radius:10px;background:${gm.bg};color:${gm.color};font-size:12px;font-weight:700;">${gm.label} · ${escHtml(lordInfo.hpText)}+1血</span>
										</div>
										<div style="font-size:13px;color:#e6cfa4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${skillNames}</div>
									</div>
								</div>
							`;
						}
					}
				}

				const lordGeneralName = game.zhu?.name ? getDiyGeneralById(game.zhu.name)?.name || get.translation(game.zhu.name) : "";
				const seatSummary =
					game.me === game.zhu
						? `你的座次与身份：1号位 · ${roleLabelMap.zhu}（主公先选）`
						: `你的座次与身份：${mySeatNum}号位 · ${roleLabelMap[game.me.identity] || game.me.identity}｜1号位主公：${lordGeneralName}`;

				const availableIds =
					game.me === game.zhu
						? lordPool.filter(id => !used.has(id))
						: allIds.filter(id => !used.has(id));
				const picked = await showCustomChooseOverlay({
					title:
						game.me === game.zhu
							? `身份场（${game.players.length}人军争）· 主公先选`
							: `身份场（${game.players.length}人军争）· 自由点将`,
					seatSummary,
					mode: "pointpick",
					poolIds: availableIds,
					lordInfoHtml,
					timeoutSec: 30,
				});

				const myId = picked.myPick;
				game.me.init(myId);
				used.add(myId);

				const remaining = () => allIds.filter(id => !used.has(id));

				// 3. 其余 AI 按座次依次选将
				for (const p of game.players) {
					if (p === game.me || p === game.zhu) {
						continue;
					}
					const pool = remaining();
					const pickId = pool[Math.floor(Math.random() * pool.length)];
					if (pickId) {
						p.init(pickId);
						used.add(pickId);
					}
				}

				if (game.zhu && game.players.length > 4 && !game.zhu.isInitFilter("noZhuHp")) {
					game.zhu.maxHp++;
					game.zhu.hp++;
					game.zhu.update();
				}
				for (const p of game.players) {
					p.node.name.dataset.nature = get.groupnature(p.group);
				}
				_status.characterlist = allIds.filter(id => !used.has(id));
				setTimeout(() => ui.arena.classList.remove("choose-character"), 300);
			});
			return next;
		};
	}
}
