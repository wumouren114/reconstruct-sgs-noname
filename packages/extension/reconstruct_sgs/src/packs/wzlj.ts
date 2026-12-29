import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

function getStealableSkills(player: Player, target: Player): string[] {
	return target.getSkills(null, false, false).filter((s: string) => {
		if (player.hasSkill(s)) {
			return false;
		}
		const info = get.info(s);
		if (!info) {
			return false;
		}
		if (
			info.limited ||
			info.forced ||
			info.locked ||
			info.zhuSkill ||
			info.juexingji ||
			info.dutySkill ||
			info.charlotte ||
			info.vanish ||
			info.sub
		) {
			return false;
		}
		return true;
	});
}

function getEnabledEquipSlots(player: Player): number[] {
	const res: number[] = [];
	for (let i = 1; i <= 5; i++) {
		if (!player.isDisabled(i)) {
			res.push(i);
		}
	}
	return res;
}

function getDisabledEquipSlots(player: Player): number[] {
	const res: number[] = [];
	for (let i = 1; i <= 5; i++) {
		if (player.isDisabled(i)) {
			res.push(i);
		}
	}
	return res;
}

interface WeigongState {
	x: number;
	drawPenalty: number;
	distMinus: boolean;
}

function getWeigongState(target: Player): WeigongState {
	if (!target.storage.diy_weigong_state) {
		target.storage.diy_weigong_state = { x: 0, drawPenalty: 0, distMinus: false };
	}
	return target.storage.diy_weigong_state;
}

function syncWeigongDebuff(target: Player): void {
	const st = getWeigongState(target);
	if (st.x > 0) {
		if (!target.hasSkill("diy_weigong_debuff")) {
			target.addSkill("diy_weigong_debuff");
		}
		target.storage.diy_weigong_debuff = st.x;
		target.markSkill("diy_weigong_debuff");
	} else {
		st.x = 0;
		st.drawPenalty = 0;
		st.distMinus = false;
		if (target.hasSkill("diy_weigong_debuff")) {
			target.removeSkill("diy_weigong_debuff");
		}
		target.unmarkSkill("diy_weigong_debuff");
	}
}

async function executeWeigong(player: Player, target: Player, isPhaseEndTrigger: boolean): Promise<void> {
	if (!player.isIn() || !target.isIn()) {
		return;
	}
	const st = getWeigongState(target);
	st.x = Math.min(3, (st.x || 0) + 1);
	const curX = st.x;

	// 先赋予【突围】：出牌阶段至本回合结束；回合结束阶段（治严）则在本次围攻结算期间生效
	let addedTempDirect = false;
	if (isPhaseEndTrigger) {
		if (!target.hasSkill("diy_tuwei")) {
			target.addSkill("diy_tuwei");
			addedTempDirect = true;
		}
	} else {
		target.addTempSkill("diy_tuwei");
	}

	try {
		if (curX >= 1) {
			st.drawPenalty += 1;
		}
		if (curX >= 2) {
			st.distMinus = true;
		}
		syncWeigongDebuff(target);

		if (curX >= 3) {
			// 第 3 项：先永久清除 X 及已叠加的 1、2 项效果，再令所有与其距离为 1 的角色视为对其使用一张【杀】
			st.x = 0;
			st.drawPenalty = 0;
			st.distMinus = false;
			syncWeigongDebuff(target);

			const attackers = game
				.filterPlayer(p => p !== target && p.isIn() && get.distance(p, target) === 1)
				.sortBySeat(player);
			for (const attacker of attackers) {
				if (!target.isIn()) {
					break;
				}
				if (attacker.isIn() && attacker.canUse({ name: "sha", isCard: true }, target, false)) {
					await attacker.useCard({ name: "sha", isCard: true }, target, false);
				}
			}
		}
	} finally {
		if (addedTempDirect && target.hasSkill("diy_tuwei")) {
			target.removeSkill("diy_tuwei");
		}
	}
}

const PHASE_NAMES = ["phaseZhunbei", "phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"] as const;

function getCurrentPhaseEventObj(event: any): any {
	for (const pName of PHASE_NAMES) {
		const p = event?.getParent?.(pName);
		if (p && p.name === pName) {
			return p;
		}
	}
	return null;
}

const PHASE_CARD_META: Record<string, { label: string; cls: string }> = {
	phaseJudge: { label: "判定阶段", cls: "diy-xd-judge" },
	phaseDraw: { label: "摸牌阶段", cls: "diy-xd-draw" },
	phaseUse: { label: "出牌阶段", cls: "diy-xd-use" },
	phaseDiscard: { label: "弃牌阶段", cls: "diy-xd-discard" },
};

/**
 * 乐进【先登】观星式可拖拽阶段排序弹窗（支持鼠标/触控拖拽 + 点击两卡互换双交互）
 */
function openPhaseReorderModal(defaultMiddle: string[]): Promise<string[]> {
	return new Promise(resolve => {
		const existing = document.getElementById("diy-xd-backdrop");
		if (existing) {
			existing.remove();
		}

		let items = defaultMiddle.map((phase, idx) => ({ id: idx, phase }));
		let selectedIdx: number | null = null;
		let dragSrcIdx: number | null = null;

		const backdrop = document.createElement("div");
		backdrop.id = "diy-xd-backdrop";
		backdrop.className = "diy-xd-backdrop";

		const modal = document.createElement("div");
		modal.className = "diy-xd-modal";
		modal.innerHTML = `
			<div class="diy-xd-header">
				<div class="diy-xd-title">先登 · 排兵布阵</div>
				<div class="diy-xd-sub">拖动中间阶段卡片（或依次点击两张卡片互换）调整本回合阶段执行顺序</div>
			</div>
			<div class="diy-xd-track">
				<div class="diy-xd-fixed diy-xd-fixed-start">准备阶段<br><span>固定最前</span></div>
				<div class="diy-xd-list" id="diy-xd-list"></div>
				<div class="diy-xd-fixed diy-xd-fixed-end">结束阶段<br><span>固定最后</span></div>
			</div>
			<div class="diy-xd-footer">
				<button type="button" id="diy-xd-reset" class="diy-xd-btn diy-xd-btn-sub">恢复默认</button>
				<button type="button" id="diy-xd-confirm" class="diy-xd-btn diy-xd-btn-ok">确定排序</button>
			</div>
		`;
		backdrop.appendChild(modal);
		document.documentElement.appendChild(backdrop);

		const listEl = modal.querySelector("#diy-xd-list") as HTMLElement;

		const render = () => {
			listEl.innerHTML = "";
			let useCounter = 0;
			const totalUse = items.filter(it => it.phase === "phaseUse").length;
			items.forEach((it, idx) => {
				const meta = PHASE_CARD_META[it.phase] ?? { label: it.phase, cls: "diy-xd-use" };
				let title = meta.label;
				if (it.phase === "phaseUse" && totalUse > 1) {
					useCounter++;
					title = `${meta.label} ${useCounter}`;
				}
				const card = document.createElement("div");
				card.className = `diy-xd-card ${meta.cls}${selectedIdx === idx ? " is-selected" : ""}`;
				card.draggable = true;
				card.dataset.idx = String(idx);
				card.dataset.phase = it.phase;
				card.innerHTML = `<span class="diy-xd-order">${idx + 1}</span><span class="diy-xd-name">${title}</span>`;

				card.addEventListener("click", () => {
					if (selectedIdx === null) {
						selectedIdx = idx;
						render();
					} else if (selectedIdx === idx) {
						selectedIdx = null;
						render();
					} else {
						const tmp = items[selectedIdx];
						items[selectedIdx] = items[idx];
						items[idx] = tmp;
						selectedIdx = null;
						render();
					}
				});

				card.addEventListener("dragstart", e => {
					dragSrcIdx = idx;
					card.classList.add("is-dragging");
					if (e.dataTransfer) {
						e.dataTransfer.effectAllowed = "move";
						e.dataTransfer.setData("text/plain", String(idx));
					}
				});
				card.addEventListener("dragend", () => {
					dragSrcIdx = null;
					card.classList.remove("is-dragging");
				});
				card.addEventListener("dragover", e => {
					e.preventDefault();
					if (e.dataTransfer) {
						e.dataTransfer.dropEffect = "move";
					}
				});
				card.addEventListener("drop", e => {
					e.preventDefault();
					const from = dragSrcIdx ?? Number(e.dataTransfer?.getData("text/plain"));
					if (!Number.isFinite(from) || from < 0 || from >= items.length || from === idx) {
						return;
					}
					const [moved] = items.splice(from, 1);
					items.splice(idx, 0, moved);
					selectedIdx = null;
					render();
				});

				listEl.appendChild(card);
			});
		};

		render();

		modal.querySelector("#diy-xd-reset")?.addEventListener("click", () => {
			items = defaultMiddle.map((phase, idx) => ({ id: idx, phase }));
			selectedIdx = null;
			render();
		});
		modal.querySelector("#diy-xd-confirm")?.addEventListener("click", () => {
			const ordered = items.map(it => it.phase);
			backdrop.remove();
			resolve(ordered);
		});
	});
}

export const wzljPack: PackBundle = {
	sortKey: "reconstruct_sgs_wzlj",
	sortName: "五子良将",
	character: {
		diy_wzlj_zhanghe: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_qiaobian", "diy_zhouxuan", "diy_congjun"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_zhanghe.webp",
		},
		diy_wzlj_zhangliao: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_tuxi", "diy_zhenjin"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_zhangliao.webp",
		},
		diy_wzlj_yujin: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_jieyue", "diy_baozu"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_yujin.webp",
		},
		diy_wzlj_xuhuang: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_weigong", "diy_zhiyan"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_xuhuang.webp",
		},
		diy_wzlj_yuejin: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_xiandeng", "diy_danlie"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_yuejin.webp",
		},
	},
	characterTitle: {
		diy_wzlj_zhanghe: "壮侯",
		diy_wzlj_zhangliao: "威震逍遥",
		diy_wzlj_yujin: "假节毅重",
		diy_wzlj_xuhuang: "周亚夫之风",
		diy_wzlj_yuejin: "先登胆烈",
	},
	skill: {
		diy_qiaobian: {
			audio: "qiaobian",
			forced: true,
			group: ["diy_qiaobian_recover", "diy_qiaobian_draw"],
			subSkill: {
				recover: {
					audio: "qiaobian",
					trigger: {
						player: "damageEnd",
						global: "roundStart",
					},
					forced: true,
					filter(event, player) {
						const lostOriginal: string[] = [];
						if (player.storage.diy_qiaobian_draw_lost) {
							lostOriginal.push("diy_qiaobian_draw");
						}
						for (const s of ["diy_zhouxuan", "diy_congjun"]) {
							if (!player.hasSkill(s)) {
								lostOriginal.push(s);
							}
						}
						const canRestore = player.isLinked() || player.isTurnedOver();
						return lostOriginal.length > 0 || canRestore;
					},
					async content(event, trigger, player) {
						const lostOriginal: string[] = [];
						if (player.storage.diy_qiaobian_draw_lost) {
							lostOriginal.push("diy_qiaobian_draw");
						}
						for (const s of ["diy_zhouxuan", "diy_congjun"]) {
							if (!player.hasSkill(s)) {
								lostOriginal.push(s);
							}
						}
						const canRestore = player.isLinked() || player.isTurnedOver();
						const controls: string[] = [];
						const optSkill = "恢复一个已失去的技能";
						const optReset = "复原武将牌";
						if (lostOriginal.length > 0) {
							controls.push(optSkill);
						}
						if (canRestore) {
							controls.push(optReset);
						}
						if (!controls.length) {
							return;
						}
						let chosen = controls[0];
						if (controls.length > 1) {
							const { control } = (await player
								.chooseControl(controls)
								.set("prompt", "巧变：选择一项执行")
								.set("ai", () => {
									if (player.isTurnedOver()) {
										return optReset;
									}
									return optSkill;
								})
								.forResult()) ?? {};
							if (control) {
								chosen = control;
							}
						}
						if (chosen === optSkill && lostOriginal.length > 0) {
							let picked = lostOriginal[0];
							if (lostOriginal.length > 1) {
								const { control } = (await player
									.chooseControl(lostOriginal)
									.set("prompt", "巧变：选择恢复一个已失去的技能")
									.set("ai", () => {
										if (lostOriginal.includes("diy_qiaobian_draw")) {
											return "diy_qiaobian_draw";
										}
										if (lostOriginal.includes("diy_zhouxuan")) {
											return "diy_zhouxuan";
										}
										return lostOriginal[0];
									})
									.forResult()) ?? {};
								if (control) {
									picked = control;
								}
							}
							if (picked === "diy_qiaobian_draw") {
								player.storage.diy_qiaobian_draw_lost = false;
								game.log(player, "恢复了【巧变②（增减技能摸牌）】");
								await player.draw(1);
							} else {
								await player.addSkills([picked]);
							}
						} else if (chosen === optReset) {
							if (player.isLinked()) {
								await player.link(false);
							}
							if (player.isTurnedOver()) {
								await player.turnOver(false);
							}
						}
					},
				},
				draw: {
					audio: "qiaobian",
					trigger: {
						player: "changeSkillsAfter",
					},
					forced: true,
					filter(event, player) {
						if (!_status.gameStarted || player.storage.diy_qiaobian_draw_lost) {
							return false;
						}
						const added = (event.addSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						const removed = (event.removeSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						return added.length + removed.length > 0;
					},
					async content(event, trigger, player) {
						const added = (trigger.addSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						const removed = (trigger.removeSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						const num = added.length + removed.length;
						if (num > 0) {
							await player.draw(num);
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_zhouxuan: {
			audio: "qiaobian",
			enable: ["chooseToUse"],
			mod: {
				targetInRange(card) {
					if (card?.diy_zhouxuan_card || get.event().skill === "diy_zhouxuan" || get.event().skill === "diy_zhouxuan_backup") {
						return true;
					}
				},
				cardUsable(card) {
					if (card?.diy_zhouxuan_card || get.event().skill === "diy_zhouxuan" || get.event().skill === "diy_zhouxuan_backup") {
						return Infinity;
					}
				},
			},
			filter(event, player) {
				// 检查是否存在至少 1 个可失去的技能（严禁包含巧变① diy_qiaobian）
				const removable = player
					.getSkills(null, false, false)
					.filter((s: string) => s !== "diy_qiaobian" && !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
				if (!player.storage.diy_qiaobian_draw_lost) {
					removable.push("diy_qiaobian_draw");
				}
				if (!removable.length) {
					return false;
				}
				const used: string[] = player.storage.diy_zhouxuan_used ?? [];
				const cardNames = lib.inpile.filter((name: string) => {
					const t = get.type(name);
					if (t !== "basic" && t !== "trick") {
						return false;
					}
					return name === "wuxie" || !used.includes(name);
				});
				return cardNames.some((name: string) => event.filterCard({ name, isCard: true, diy_zhouxuan_card: true }, player, event));
			},
			chooseButton: {
				dialog(event, player) {
					const used: string[] = player.storage.diy_zhouxuan_used ?? [];
					const list: [string, string, string][] = [];
					for (const name of lib.inpile) {
						const t = get.type(name);
						if (t !== "basic" && t !== "trick") {
							continue;
						}
						if (name !== "wuxie" && used.includes(name)) {
							continue;
						}
						if (event.filterCard({ name, isCard: true, diy_zhouxuan_card: true }, player, event)) {
							list.push([t, "", name]);
						}
					}
					return ui.create.dialog("周旋：选择视为使用的基本牌或普通锦囊牌", [list, "vcard"]);
				},
				check(button) {
					const player = get.player();
					const name: string = button.link[2];
					const hasStolen = Boolean(player.storage.diy_congjun_locked);
					const hasCongjun = player.hasSkill("diy_congjun");
					const hasFuel = hasStolen || hasCongjun;
					if (!hasFuel && name !== "tao" && name !== "jiu" && name !== "wuxie") {
						return 0;
					}
					const base = player.getUseValue({ name, isCard: true, diy_zhouxuan_card: true });
					if (base <= 0) {
						return 0;
					}
					// 持有偷来的技能时（烧掉可触发巧变②摸1牌并解锁从军），积极印强力不可抵消牌打爆发
					let bonus = 0;
					if (hasStolen) {
						if (["wuzhong", "shunshou", "guohe", "juedou", "sha", "nanman", "wanjian"].includes(name)) {
							bonus += 5;
						}
					}
					// 敌方残血（1血）时，不可抵消【杀】/【决斗】高优先级斩杀
					if ((name === "sha" || name === "juedou") && game.hasPlayer(p => get.attitude(player, p) < 0 && p.hp <= 1)) {
						bonus += 6;
					}
					return base + bonus;
				},
				backup(links) {
					const cardName: string = links[0][2];
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: cardName, isCard: true, diy_zhouxuan_card: true },
						async precontent(event, trigger, player) {
							const removable = player
								.getSkills(null, false, false)
								.filter((s: string) => s !== "diy_qiaobian" && !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
							if (!player.storage.diy_qiaobian_draw_lost) {
								removable.push("diy_qiaobian_draw");
							}
							if (!removable.length) {
								return;
							}
							const stolenSkill: string | undefined = player.storage.diy_congjun_locked?.skill;
							const res = await player
								.chooseControl(removable)
								.set("prompt", `周旋：选择失去一个技能，视为使用【${get.translation(cardName)}】`)
								.set("ai", () => {
									// AI 优先烧偷来的技能或从军，绝不随意烧巧变②
									if (stolenSkill && removable.includes(stolenSkill)) {
										return stolenSkill;
									}
									if (removable.includes("diy_congjun")) {
										return "diy_congjun";
									}
									if (removable.includes("diy_zhouxuan")) {
										return "diy_zhouxuan";
									}
									return removable[0];
								})
								.forResult();
							const chosen = res?.control || removable[0];
							if (chosen === "diy_qiaobian_draw") {
								// 失去【巧变】②自身时，先按失去技能摸 1 牌再失效
								await player.draw(1);
								player.storage.diy_qiaobian_draw_lost = true;
								game.log(player, "失去了【巧变②（增减技能摸牌）】");
							} else {
								await player.removeSkills([chosen]);
							}
						},
						onuse(result, player) {
							if (cardName !== "wuxie") {
								if (!Array.isArray(player.storage.diy_zhouxuan_used)) {
									player.storage.diy_zhouxuan_used = [];
								}
								player.storage.diy_zhouxuan_used.add(cardName);
							}
						},
					};
				},
				prompt(links) {
					return `周旋：失去一个技能，无距离次数限制且不可抵消地视为使用【${get.translation(links[0][2])}】`;
				},
			},
			group: ["diy_zhouxuan_uncounterable", "diy_zhouxuan_clear"],
			subSkill: {
				uncounterable: {
					trigger: {
						player: "useCard",
					},
					forced: true,
					popup: false,
					filter(event) {
						return Boolean(event.card?.diy_zhouxuan_card || event.skill === "diy_zhouxuan_backup");
					},
					async content(event, trigger) {
						if (trigger.card.name === "sha") {
							trigger.directHit.addArray(game.players);
						} else if (get.type(trigger.card) === "trick") {
							trigger.nowuxie = true;
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_zhouxuan_used = [];
					},
				},
			},
			ai: {
				order: 7,
				save: true,
				respondShan: true,
				threaten: 1.9,
			},
		},
		diy_congjun: {
			audio: "qiaobian",
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				if (player.storage.diy_congjun_locked) {
					return false;
				}
				if (event.player === player || !event.player.isIn()) {
					return false;
				}
				if (!player.hasCards("he", c => lib.filter.cardDiscardable(c, player))) {
					return false;
				}
				const origSkills: string[] = lib.character[event.player.name]?.skills ?? [];
				return origSkills.some(s => {
					const info = lib.skill[s];
					return Boolean(info && info.enable !== "phaseUse" && !player.hasSkill(s));
				});
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseToDiscard({
						prompt: `从军：你可以弃置一张牌，获得${get.translation(trigger.player)}武将牌上一个非出牌阶段专属技能`,
						position: "he",
						selectCard: 1,
						chooseonly: true,
						ai(card) {
							return 6 - get.value(card);
						},
					})
					.forResult();
			},
			logTarget: "player",
			async content(event, trigger, player) {
				const target = trigger.player;
				await player.discard({
					cards: event.cards,
					discarder: player,
				});
				const origSkills: string[] = lib.character[target.name]?.skills ?? [];
				const candidates = origSkills.filter(s => {
					const info = lib.skill[s];
					return Boolean(info && info.enable !== "phaseUse" && !player.hasSkill(s));
				});
				if (!candidates.length) {
					return;
				}
				let stolen = candidates[0];
				if (candidates.length > 1) {
					const res = await player
						.chooseControl(candidates)
						.set("prompt", `从军：选择获得${get.translation(target)}的一个技能`)
						.set("ai", () => {
							const useful = candidates.find(s => !lib.skill[s]?.limited && !lib.skill[s]?.juexingji && !lib.skill[s]?.zhuSkill);
							return useful || candidates[0];
						})
						.forResult();
					if (res?.control) {
						stolen = res.control;
					}
				}
				const info = lib.skill[stolen];
				player.storage.diy_congjun_locked = {
					skill: stolen,
					source: target,
				};
				if (info && (info.juexingji || info.limited || info.zhuSkill)) {
					player.storage.diy_congjun_blocked = stolen;
					player.addSkill("diy_congjun_blocker");
				}
				await player.addSkills([stolen]);
			},
			group: ["diy_congjun_unlock", "diy_congjun_phaseEnd"],
			subSkill: {
				blocker: {
					charlotte: true,
					skillBlocker(skill, player) {
						return skill === player.storage.diy_congjun_blocked;
					},
				},
				unlock: {
					trigger: {
						player: "changeSkillsAfter",
					},
					silent: true,
					filter(event, player) {
						const locked = player.storage.diy_congjun_locked;
						return Boolean(locked && (event.removeSkill ?? []).includes(locked.skill));
					},
					async content(event, trigger, player) {
						delete player.storage.diy_congjun_locked;
						delete player.storage.diy_congjun_blocked;
						player.removeSkill("diy_congjun_blocker");
					},
				},
				phaseEnd: {
					trigger: {
						global: "phaseEnd",
					},
					silent: true,
					filter(event, player) {
						const locked = player.storage.diy_congjun_locked;
						return Boolean(locked && locked.source === event.player && locked.source.isIn() && player.hasSkill(locked.skill));
					},
					async content(event, trigger, player) {
						const locked = player.storage.diy_congjun_locked;
						if (!locked || !locked.source?.isIn() || !player.hasSkill(locked.skill)) {
							return;
						}
						const res = await locked.source
							.chooseBool({
								prompt: `从军：是否令${get.translation(player)}失去【${get.translation(locked.skill)}】？`,
							})
							.set("ai", () => get.attitude(locked.source, player) < 0)
							.forResult();
						if (res?.bool) {
							await player.removeSkills([locked.skill]);
						}
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		// ================= 张辽 =================
		diy_tuxi: {
			audio: "retuxi",
			enable: "phaseUse",
			filter(event, player) {
				if (player.storage.diy_tuxi_locked) {
					return false;
				}
				if (!getEnabledEquipSlots(player).length) {
					return false;
				}
				const used: Player[] = player.storage.diy_tuxi_targets ?? [];
				return game.hasPlayer(
					t => t !== player && !used.includes(t) && (t.countCards("he") > 0 || getStealableSkills(player, t).length > 0)
				);
			},
			filterTarget(card, player, target) {
				const used: Player[] = player.storage.diy_tuxi_targets ?? [];
				return (
					target !== player &&
					!used.includes(target) &&
					(target.countCards("he") > 0 || getStealableSkills(player, target).length > 0)
				);
			},
			async content(event, trigger, player) {
				const target: Player = event.target;
				const enabled = getEnabledEquipSlots(player);
				if (!enabled.length) {
					return;
				}
				const slotControls = enabled.map(i => `equip${i}`);
				let chosenSlot = slotControls[0];
				if (slotControls.length > 1) {
					const { control } =
						(await player
							.chooseControl(slotControls)
							.set("prompt", "突袭：选择废除一个装备栏")
							.set("ai", () => {
								// 优先废除空置的防御马(equip3)/宝物(equip5)/进攻马(equip4)，尽量保留已有装备的槽位与武器栏(equip1)
								const order = ["equip3", "equip5", "equip4", "equip2", "equip1"];
								for (const s of order) {
									if (slotControls.includes(s) && player.hasEmptySlot(s)) {
										return s;
									}
								}
								for (const s of order) {
									if (slotControls.includes(s)) {
										return s;
									}
								}
								return slotControls[0];
							})
							.forResult()) ?? {};
					if (control && slotControls.includes(control)) {
						chosenSlot = control;
					}
				}
				await player.disableEquip(Number(chosenSlot.replace("equip", "")));

				if (!Array.isArray(player.storage.diy_tuxi_targets)) {
					player.storage.diy_tuxi_targets = [];
				}
				player.storage.diy_tuxi_targets.add(target);

				if (target.isIn() && target.countCards("he") > 0) {
					await player.gainPlayerCard(target, "he", true);
				}

				if (target.isIn() && player.isIn()) {
					const stealable = getStealableSkills(player, target);
					if (stealable.length > 0) {
						let stolenSkill = stealable[0];
						if (stealable.length > 1) {
							const { control } =
								(await player
									.chooseControl(stealable)
									.set("prompt", `突袭：选择获得${get.translation(target)}武将牌上的一个技能`)
									.set("ai", () => stealable[0])
									.forResult()) ?? {};
							if (control && stealable.includes(control)) {
								stolenSkill = control;
							}
						}
						player.storage.diy_tuxi_stolen = { target, skill: stolenSkill };
						await target.removeSkills([stolenSkill]);
						await player.addSkills([stolenSkill]);
					}
				}
				player.storage.diy_tuxi_locked = true;
			},
			group: ["diy_tuxi_unlock", "diy_tuxi_clear"],
			subSkill: {
				unlock: {
					trigger: {
						source: "damageSource",
						player: ["phaseAfter", "dieAfter"],
					},
					forced: true,
					silent: true,
					filter(event, player) {
						return Boolean(player.storage.diy_tuxi_locked || player.storage.diy_tuxi_stolen);
					},
					async content(event, trigger, player) {
						delete player.storage.diy_tuxi_locked;
						const stolen = player.storage.diy_tuxi_stolen;
						if (stolen) {
							delete player.storage.diy_tuxi_stolen;
							const { target, skill } = stolen;
							if (player.hasSkill(skill)) {
								await player.removeSkills([skill]);
							}
							if (target?.isIn() && !target.hasSkill(skill)) {
								await target.addSkills([skill]);
							}
						}
					},
				},
				clear: {
					trigger: {
						player: ["phaseBegin", "phaseAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_tuxi_targets;
					},
				},
			},
			ai: {
				order: 7.5,
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						const enabled = getEnabledEquipSlots(player);
						// 若只剩武器栏且装备区有武器，谨慎保留
						if (enabled.length === 1 && enabled[0] === 1 && player.getEquips(1).length > 0 && target.countCards("he") === 0) {
							return 0;
						}
						const stealable = getStealableSkills(player, target).length;
						return -2 - stealable * 1.2 - (target.countCards("he") > 0 ? 1 : 0);
					},
				},
				threaten: 1.9,
			},
		},
		diy_zhenjin: {
			audio: "zhenjin",
			locked: true,
			marktext: "震",
			intro: {
				name: "震津",
				content: "mark",
			},
			mod: {
				cardUsable(card) {
					if (
						card?.hasGaintag?.("diy_zhenjin_nolimit") ||
						(Array.isArray(card?.cards) && card.cards.some((c: Card) => c.hasGaintag?.("diy_zhenjin_nolimit")))
					) {
						return Infinity;
					}
				},
			},
			group: ["diy_zhenjin_deal", "diy_zhenjin_extraUse", "diy_zhenjin_damaged"],
			subSkill: {
				deal: {
					audio: "zhenjin",
					trigger: {
						source: "damageSource",
					},
					forced: true,
					async content(event, trigger, player) {
						player.addMark("diy_zhenjin", 1);
						const m = player.countMark("diy_zhenjin");
						// 震津 >= 10：永久切换至逍遥津策马冲阵二阶立绘（本局保持）
						if (m >= 10 && !player.storage.diy_zhangliao_mounted) {
							player.storage.diy_zhangliao_mounted = true;
							game.log(player, "威震逍遥津，策马冲阵！");
							const mountedImg = "extension/reconstruct_sgs/image/character/diy_wzlj_zhangliao_mounted.webp";
							game.broadcastAll(
								(p, img) => {
									try {
										if (p.name === "diy_wzlj_zhangliao" && p.node?.avatar) {
											p.smoothAvatar?.(false);
											p.node.avatar.setBackgroundImage(img);
										} else if (p.name2 === "diy_wzlj_zhangliao" && p.node?.avatar2) {
											p.smoothAvatar?.(true);
											p.node.avatar2.setBackgroundImage(img);
										}
									} catch {}
								},
								player,
								mountedImg
							);
						}
						// 2 的倍数：恢复一个已废除的装备栏
						if (m > 0 && m % 2 === 0) {
							const disabled = getDisabledEquipSlots(player);
							if (disabled.length > 0) {
								const controls = disabled.map(i => `equip${i}`);
								let chosen = controls[0];
								if (controls.length > 1) {
									const { control } =
										(await player
											.chooseControl(controls)
											.set("prompt", "震津：选择恢复一个已废除的装备栏")
											.set("ai", () => {
												const order = ["equip1", "equip2", "equip4", "equip5", "equip3"];
												for (const s of order) {
													if (controls.includes(s)) {
														return s;
													}
												}
												return controls[0];
											})
											.forResult()) ?? {};
									if (control && controls.includes(control)) {
										chosen = control;
									}
								}
								await player.enableEquip(Number(chosen.replace("equip", "")));
							}
						}
						// 3 的倍数：下张伤害牌额外结算一次
						if (m > 0 && m % 3 === 0) {
							player.storage.diy_zhenjin_extra = (player.storage.diy_zhenjin_extra || 0) + 1;
							game.log(player, "的下一张伤害牌将额外结算一次");
						}
					},
				},
				extraUse: {
					audio: "zhenjin",
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter(event, player) {
						return Boolean(get.tag(event.card, "damage") > 0 && (player.storage.diy_zhenjin_extra || 0) > 0);
					},
					async content(event, trigger, player) {
						player.storage.diy_zhenjin_extra--;
						trigger.effectCount = (trigger.effectCount || 1) + 1;
						game.log(player, "的【震津】令", trigger.card, "额外结算一次");
					},
				},
				damaged: {
					audio: "zhenjin",
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					filter(event, player) {
						return player.countMark("diy_zhenjin") > 0;
					},
					async content(event, trigger, player) {
						player.removeMark("diy_zhenjin", 1);
						const drawRes = (await player.draw(1).forResult()) ?? {};
						const drawn: Card[] = Array.isArray(drawRes) ? drawRes : (drawRes.cards ?? []);
						const inHand = drawn.filter(c => player.getCards("h").includes(c));
						if (inHand.length) {
							player.addGaintag(inHand, "diy_zhenjin_nolimit");
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 于禁 =================
		diy_jieyue: {
			audio: "jieyue",
			enable: "phaseUse",
			position: "h",
			selectCard: 1,
			discard: false,
			lose: false,
			delay: false,
			group: ["diy_jieyue_clear"],
			filter(event, player) {
				const used: string[] = Array.isArray(player.storage.diy_jieyue_types) ? player.storage.diy_jieyue_types : [];
				return (
					game.hasPlayer(t => t !== player) &&
					player.hasCards("h", c => !used.includes(get.type(c, "trick")))
				);
			},
			filterCard(card, player) {
				const used: string[] = Array.isArray(player.storage.diy_jieyue_types) ? player.storage.diy_jieyue_types : [];
				return !used.includes(get.type(card, "trick"));
			},
			filterTarget: lib.filter.notMe,
			check(card) {
				const player = get.player();
				const t = get.type(card, "trick");
				if (t === "equip") {
					// 若场上有装备数 >= 2 的角色，优先交出多余装备牌拆对手装并摸多张牌
					if (game.hasPlayer(p => p !== player && p.countCards("e") >= 1)) {
						return 9 - get.value(card, player) * 0.4;
					}
					return 0;
				}
				if (t === "basic") {
					if (player.isDamaged()) {
						return 8 - get.value(card, player) * 0.5;
					}
					if (card.name === "sha" && game.hasPlayer(p => p !== player && get.attitude(player, p) > 0)) {
						return 6.5;
					}
					return 0;
				}
				if (t === "trick") {
					if (player.getUseValue(card) <= 4.5 && game.hasPlayer(p => p !== player && get.attitude(player, p) < 0 && p.countCards("h") >= 2)) {
						return 7.5 - get.value(card, player) * 0.5;
					}
					return 0;
				}
				return 0;
			},
			async content(event, trigger, player) {
				const card: Card | undefined = event.cards?.[0];
				const target: Player | undefined = event.target;
				if (!card || !target || !target.isIn()) {
					return;
				}
				const cardType = get.type(card, "trick");
				if (!Array.isArray(player.storage.diy_jieyue_types)) {
					player.storage.diy_jieyue_types = [];
				}
				player.storage.diy_jieyue_types.add(cardType);
				await player.give(card, target);

				if (cardType === "basic") {
					if (player.isIn() && player.isDamaged()) {
						await player.recover(1);
					}
					if (
						player.isIn() &&
						target.isIn() &&
						game.hasPlayer(t => t !== target && target.canUse({ name: "sha" }, t, false))
					) {
						const tRes =
							(await player
								.chooseTarget({
									prompt: `节钺：指定一名${get.translation(target)}攻击范围内的合法目标，令其对该角色使用一张【杀】`,
									filterTarget(c, p, t) {
										return t !== target && target.canUse({ name: "sha" }, t, false);
									},
									forced: true,
									ai(t) {
										return get.effect(t, { name: "sha" }, target, player);
									},
								})
								.forResult()) ?? {};
						const shaTarget: Player | undefined = tRes.targets?.[0];
						if (shaTarget && target.isIn()) {
							const useNext = target.chooseToUse(
								`节钺：你可以对${get.translation(shaTarget)}使用一张【杀】`,
								(c, p, evt) => get.name(c, p) === "sha" && lib.filter.cardEnabled(c, p, evt),
								(c, p, t) => t === shaTarget,
								-1
							);
							useNext.set("addCount", false);
							await useNext.forResult();
						}
					}
				} else if (cardType === "trick") {
					if (player.isIn() && target.isIn()) {
						const cRes =
							(await player
								.chooseControl(["basic", "trick", "equip"])
								.set("prompt", `节钺：选择一种牌类型，令${get.translation(target)}弃置手牌中所有该类型的牌`)
								.set("ai", () => {
									if (get.attitude(player, target) >= 0) {
										return "equip";
									}
									return target.countCards("h") >= 3 ? "basic" : "trick";
								})
								.forResult()) ?? {};
						const chosenType = cRes.control || "basic";
						const toDiscard = target.getCards("h", c => get.type(c, "trick") === chosenType);
						if (toDiscard.length) {
							await target.discard(toDiscard);
						}
					}
				} else if (cardType === "equip") {
					if (target.isIn()) {
						const equips = target.getCards("e");
						if (equips.length) {
							await target.gain(equips, "gain2");
						}
						const eqCount = target.countCards("h", c => get.type(c) === "equip");
						if (eqCount > 0 && player.isIn()) {
							await player.draw(eqCount);
						}
					}
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: ["phaseUseEnd", "phaseEnd"],
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_jieyue_types = [];
					},
				},
			},
			ai: {
				order: 7.5,
				result: {
					target(player, target) {
						const card = ui.selected.cards?.[0];
						if (!card) {
							return 0;
						}
						const t = get.type(card, "trick");
						const att = get.attitude(player, target);
						if (t === "basic") {
							if (att > 0) {
								return 2 + (player.isDamaged() ? 2.5 : 0);
							}
							return player.isDamaged() ? 1.2 : 0;
						}
						if (t === "trick") {
							return att < 0 ? -2.5 - Math.min(3, target.countCards("h")) * 0.5 : 0;
						}
						if (t === "equip") {
							const eCount = target.countCards("e");
							if (att < 0 && eCount >= 1) {
								return -2 - eCount * 1.5;
							}
							if (att > 0 && eCount >= 2) {
								return 2 + eCount;
							}
							return 0;
						}
						return 0;
					},
				},
				threaten: 1.8,
			},
		},
		diy_baozu: {
			audio: "zhenjun",
			trigger: {
				global: "useCardToTargeted",
			},
			direct: true,
			group: ["diy_baozu_clear"],
			filter(event, player) {
				const target = event.target;
				if (!target || target === player || !target.isIn()) {
					return false;
				}
				if (get.distance(player, target) !== 1) {
					return false;
				}
				const used: Player[] = Array.isArray(player.storage.diy_baozu_targets) ? player.storage.diy_baozu_targets : [];
				return !used.includes(target);
			},
			async content(event, trigger, player) {
				const target: Player = trigger.target;
				const myH = player.countCards("h");
				const tgH = target.countCards("h");

				if (myH !== tgH) {
					const optSelf = `调整自己手牌至${tgH}张（${tgH > myH ? `摸${Math.min(5, tgH - myH)}` : `弃${Math.min(5, myH - tgH)}`}）`;
					const optTarget = `令${get.translation(target)}手牌调整至${myH}张（${myH > tgH ? `摸${Math.min(5, myH - tgH)}` : `弃${Math.min(5, tgH - myH)}`}）`;
					const res =
						(await player
							.chooseControl([optSelf, optTarget, "cancel2"])
							.set("prompt", `保卒：${get.translation(target)}成为牌的目标，手牌数不同（你${myH}张 vs 其${tgH}张）`)
							.set("ai", () => {
								const att = get.attitude(player, target);
								if (att > 0) {
									if (myH > tgH) {
										return optTarget;
									}
									return optSelf;
								}
								if (att < 0) {
									if (tgH > myH) {
										// 压敌方手牌优先于自己补牌（当压牌 >= 2 时血赚）
										if (tgH - myH >= 2 && myH <= 2) {
											return optTarget;
										}
										return optSelf;
									}
									return "cancel2";
								}
								return tgH > myH ? optSelf : "cancel2";
							})
							.forResult()) ?? {};
					if (!res.control || res.control === "cancel2") {
						return;
					}
					player.logSkill("diy_baozu", target);
					if (!Array.isArray(player.storage.diy_baozu_targets)) {
						player.storage.diy_baozu_targets = [];
					}
					player.storage.diy_baozu_targets.add(target);

					if (res.control === optSelf) {
						const diff = tgH - myH;
						if (diff > 0) {
							await player.draw(Math.min(5, diff));
						} else if (diff < 0) {
							const d = Math.min(5, -diff, player.countDiscardableCards(player, "h"));
							if (d > 0) {
								await player.chooseToDiscard("h", d, true);
							}
						}
					} else if (res.control === optTarget) {
						const diff = myH - tgH;
						if (diff > 0) {
							await target.draw(Math.min(5, diff));
						} else if (diff < 0) {
							const d = Math.min(5, -diff, target.countDiscardableCards(target, "h"));
							if (d > 0) {
								await target.chooseToDiscard("h", d, true);
							}
						}
					}
				} else {
					const hasGoodZhenjun = game.hasPlayer(
						t =>
							t !== player &&
							get.attitude(player, t) < 0 &&
							t.countCards("he") > 0 &&
							(t.countCards("h") - t.hp >= 2 || t.countCards("e") >= 1)
					);
					const bRes =
						(await player
							.chooseBool(`保卒：与${get.translation(target)}手牌数相同（均为${myH}张），是否失去1点体力发动一次【镇军】？`)
							.set("ai", () => player.hp >= 2 && hasGoodZhenjun)
							.forResult()) ?? {};
					if (!bRes.bool) {
						return;
					}
					player.logSkill("diy_baozu", target);
					if (!Array.isArray(player.storage.diy_baozu_targets)) {
						player.storage.diy_baozu_targets = [];
					}
					player.storage.diy_baozu_targets.add(target);

					await player.loseHp(1);
					if (!player.isIn() || !game.hasPlayer(t => t.countCards("he") > 0)) {
						return;
					}
					// 自包含【镇军】结算
					const zRes =
						(await player
							.chooseTarget({
								prompt: "镇军：选择一名有牌的角色，弃置其X张牌（X为其手牌数减体力值，至少为1）",
								filterTarget(c, p, t) {
									return t.countCards("he") > 0;
								},
								forced: true,
								ai(t) {
									const att = get.attitude(player, t);
									if (att >= 0) {
										return 0;
									}
									const x = Math.max(1, t.countCards("h") - t.hp);
									return -att + Math.min(x, t.countCards("he")) * 2 + (t.countCards("e") > 0 ? 3 : 0);
								},
							})
							.forResult()) ?? {};
					const zTarget: Player | undefined = zRes.targets?.[0];
					if (!zTarget || !zTarget.isIn() || zTarget.countCards("he") === 0) {
						return;
					}
					const x = Math.max(1, zTarget.countCards("h") - zTarget.hp);
					const num = Math.min(x, zTarget.countCards("he"));
					const discRes = (await player.discardPlayerCard(zTarget, "he", num, true).forResult()) ?? {};
					const discarded: Card[] = discRes.cards ?? [];
					const hasEquip = discarded.some(c => get.type(c) === "equip");
					if (!hasEquip && player.isIn()) {
						const canSelfDiscard = player.countDiscardableCards(player, "he") > 0;
						const optD = "弃置自己一张牌";
						const optDraw = `令${get.translation(zTarget)}摸${x}张牌`;
						const opts = canSelfDiscard ? [optD, optDraw] : [optDraw];
						const fRes =
							(await player
								.chooseControl(opts)
								.set("prompt", "镇军：未弃置装备牌，请选择一项")
								.set("ai", () => {
									if (get.attitude(player, zTarget) > 0) {
										return optDraw;
									}
									return canSelfDiscard ? optD : optDraw;
								})
								.forResult()) ?? {};
						if (fRes.control === optD && canSelfDiscard) {
							await player.chooseToDiscard("he", 1, true);
						} else if (zTarget.isIn()) {
							await zTarget.draw(x);
						}
					}
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseEnd",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_baozu_targets = [];
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},

		// ================= 徐晃 =================
		diy_weigong: {
			audio: "duanliang",
			enable: "phaseUse",
			usable: 1,
			derivation: ["diy_tuwei"],
			position: "he",
			selectCard: 1,
			filterCard: lib.filter.cardDiscardable,
			filterTarget: true,
			group: ["diy_weigong_reduce"],
			check(card) {
				return 6.5 - get.value(card);
			},
			async content(event, trigger, player) {
				if (event.target?.isIn()) {
					await executeWeigong(player, event.target, false);
				}
			},
			subSkill: {
				reduce: {
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					popup: false,
					filter(event) {
						const src = event.source;
						return Boolean(src?.isIn() && (src.storage?.diy_weigong_state?.x ?? 0) > 0);
					},
					async content(event, trigger) {
						const src: Player = trigger.source;
						const st = getWeigongState(src);
						st.x = Math.max(0, st.x - 1);
						syncWeigongDebuff(src);
					},
				},
			},
			ai: {
				order: 7.8,
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						const curX = target.storage?.diy_weigong_state?.x ?? 0;
						const nearCount = game.countPlayer(p => p !== target && p.isIn() && get.distance(p, target) <= 1);
						if (curX >= 2) {
							return -4 - nearCount * 1.5;
						}
						return -2.5 - curX * 1.2;
					},
				},
				threaten: 1.9,
			},
		},
		diy_weigong_debuff: {
			charlotte: true,
			mark: true,
			marktext: "围",
			intro: {
				name: "围攻",
				content(storage, player) {
					const st = getWeigongState(player);
					const lines = [`围攻层数 X = ${st.x}`];
					if (st.drawPenalty > 0) {
						lines.push(`摸牌阶段摸牌数 -${st.drawPenalty}`);
					}
					if (st.distMinus) {
						lines.push("其他角色计算与你的距离 -1");
					}
					return lines.join("<br>");
				},
			},
			trigger: {
				player: "phaseDrawBegin2",
			},
			forced: true,
			popup: false,
			filter(event, player) {
				return !event.numFixed && (player.storage?.diy_weigong_state?.drawPenalty ?? 0) > 0;
			},
			async content(event, trigger, player) {
				const pen = player.storage?.diy_weigong_state?.drawPenalty ?? 0;
				trigger.num = Math.max(0, trigger.num - pen);
			},
			mod: {
				globalTo(from, to, distance) {
					if (from !== to && to?.storage?.diy_weigong_state?.distMinus) {
						return distance - 1;
					}
				},
			},
		},
		diy_tuwei: {
			audio: "duanliang",
			locked: true,
			mark: true,
			marktext: "突",
			intro: {
				name: "突围",
				content: "锁定技，你的其他技能失效且你的所有牌均视为【杀】；成为其他角色【杀】的目标后可打出【杀】抵消之。",
			},
			init(player, skill) {
				player.addSkillBlocker(skill);
			},
			onremove(player, skill) {
				player.removeSkillBlocker(skill);
			},
			skillBlocker(skill) {
				return skill !== "diy_tuwei" && !lib.skill[skill]?.charlotte;
			},
			mod: {
				cardname() {
					return "sha";
				},
			},
			trigger: {
				target: "useCardToTargeted",
			},
			filter(event, player) {
				return Boolean(event.card?.name === "sha" && event.player !== player && player.countCards("h") > 0);
			},
			async cost(event, trigger, player) {
				const res =
					(await player
						.chooseToRespond({ name: "sha" }, "突围：是否打出一张【杀】抵消此【杀】？")
						.set("ai", (card: Card) => {
							if (get.effect(player, trigger.card, trigger.player, player) >= 0) {
								return 0;
							}
							return 8 - get.value(card, player);
						})
						.forResult()) ?? {};
				event.result = {
					bool: Boolean(res.bool),
				};
			},
			async content(event, trigger, player) {
				trigger.getParent().excluded.add(player);
				game.log(player, "发动【突围】抵消了", trigger.card);
			},
		},
		diy_zhiyan: {
			audio: "duanliang",
			locked: true,
			group: ["diy_zhiyan_target", "diy_zhiyan_draw", "diy_zhiyan_end", "diy_zhiyan_clear"],
			subSkill: {
				target: {
					audio: "diy_zhiyan",
					trigger: {
						target: "useCardToTargeted",
					},
					forced: true,
					filter(event, player) {
						return Boolean(event.player && event.player !== player);
					},
					async content(event, trigger, player) {
						const nextCnt = (player.storage.diy_zhiyan_count ?? 0) + 1;
						player.storage.diy_zhiyan_count = nextCnt;
						player.storage.diy_zhiyan_triggered = true;

						const discardable = player.countDiscardableCards(player, "he");
						if (discardable > 0) {
							await player.chooseToDiscard("he", Math.min(nextCnt, discardable), true);
						}
						const useEvt = trigger.getParent("useCard") || trigger.getParent();
						if (useEvt) {
							useEvt._diy_zhiyan_drawers ??= [];
							useEvt._diy_zhiyan_drawers.add(player);
						}
					},
				},
				draw: {
					audio: "diy_zhiyan",
					trigger: {
						global: "useCardAfter",
					},
					forced: true,
					filter(event, player) {
						return Array.isArray(event._diy_zhiyan_drawers) && event._diy_zhiyan_drawers.includes(player);
					},
					async content(event, trigger, player) {
						if (player.isIn()) {
							await player.draw(2);
						}
					},
				},
				end: {
					audio: "diy_zhiyan",
					trigger: {
						global: "phaseEnd",
					},
					direct: true,
					filter(event, player) {
						if (!player.storage.diy_zhiyan_triggered) {
							return false;
						}
						if (player.getHistory("damage").length > 0) {
							return false;
						}
						return player.countDiscardableCards(player, "he") > 0 && game.hasPlayer(p => p.isIn());
					},
					async content(event, trigger, player) {
						const res =
							(await player
								.chooseCardTarget({
									prompt: "治严：本回合未受伤，你可以弃置一张牌并选择一名角色发动一次【围攻】",
									position: "he",
									selectCard: 1,
									filterCard: lib.filter.cardDiscardable,
									filterTarget: true,
									ai1(card) {
										return 6.5 - get.value(card, player);
									},
									ai2(target) {
										if (get.attitude(player, target) >= 0) {
											return 0;
										}
										const curX = target.storage?.diy_weigong_state?.x ?? 0;
										return 4 + curX * 2 + (4 - Math.min(4, target.hp));
									},
								})
								.forResult()) ?? {};
						if (!res.bool || !res.cards?.length || !res.targets?.length) {
							return;
						}
						player.logSkill("diy_zhiyan", res.targets);
						await player.discard(res.cards);
						if (player.isIn() && res.targets[0]?.isIn()) {
							await executeWeigong(player, res.targets[0], true);
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_zhiyan_count = 0;
						player.storage.diy_zhiyan_triggered = false;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 乐进 =================
		diy_xiandeng: {
			audio: "xiaoguo",
			marktext: "登",
			intro: {
				name: "先登",
				content(storage, player) {
					const c = player.storage.diy_xiandeng_copies ?? 0;
					return `已永久复制出牌阶段：${c}/2（当前每回合拥有 ${1 + c} 个出牌阶段）`;
				},
			},
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			direct: true,
			async content(event, trigger, player) {
				let copies: number = player.storage.diy_xiandeng_copies ?? 0;
				if (copies < 2) {
					const bRes =
						(await player
							.chooseBool(`先登：是否永久复制一个出牌阶段？（当前已复制 ${copies}/2）`)
							.set("ai", () => true)
							.forResult()) ?? {};
					if (bRes.bool) {
						player.logSkill("diy_xiandeng");
						copies++;
						player.storage.diy_xiandeng_copies = copies;
						player.markSkill("diy_xiandeng");
						game.log(player, `永久复制了一个出牌阶段（当前拥有${1 + copies}个出牌阶段）`);
					}
				}

				const phaseEvent = trigger.getParent("phase");
				if (!phaseEvent || !Array.isArray(phaseEvent.phaseList)) {
					return;
				}
				const defaultMiddle: string[] = [
					"phaseJudge",
					"phaseDraw",
					...Array<string>(1 + copies).fill("phaseUse"),
					"phaseDiscard",
				];

				let orderedMiddle: string[] = defaultMiddle.slice();
				const allowUiInHeadless = typeof location !== "undefined" && new URLSearchParams(location.search).get("diy_ui") === "1";
				const isHumanInteractive = Boolean(player === game.me && !_status.auto && (!/Headless/i.test(navigator.userAgent) || allowUiInHeadless));
				if (isHumanInteractive) {
					orderedMiddle = await openPhaseReorderModal(defaultMiddle);
				} else {
					// AI 策略：若判定区有乐不思蜀/兵粮寸断，将判定阶段挪到全部摸牌/出牌阶段之后规避跳阶段！
					const hasBadDelay = player.hasJudge("lebu") || player.hasJudge("bingliang");
					if (hasBadDelay) {
						orderedMiddle = [
							"phaseDraw",
							...Array<string>(1 + copies).fill("phaseUse"),
							"phaseDiscard",
							"phaseJudge",
						];
					} else {
						orderedMiddle = defaultMiddle.slice();
					}
				}

				const firstPhase = phaseEvent.phaseList[0] || "phaseZhunbei";
				const lastPhase = phaseEvent.phaseList[phaseEvent.phaseList.length - 1] || "phaseJieshu";
				phaseEvent.phaseList = [firstPhase, ...orderedMiddle, lastPhase];
			},
			ai: {
				threaten: 2.0,
			},
		},
		diy_danlie: {
			audio: "xiaoguo",
			locked: true,
			group: ["diy_danlie_init", "diy_danlie_trackUse", "diy_danlie_trackMove", "diy_danlie_drawMinus", "diy_danlie_trigger"],
			subSkill: {
				init: {
					trigger: {
						player: "phaseBegin",
					},
					silent: true,
					async content(event, trigger, player) {
						(player as any)._diy_danlie_changedPhases = new Set<any>();
						(player as any)._diy_danlie_phaseUsedLost = new WeakMap<object, Set<any>>();
					},
				},
				trackUse: {
					trigger: {
						player: "useCard",
					},
					silent: true,
					filter(event, player) {
						return _status.currentPhase === player && !player.hasSkill("diy_danlie_disabled");
					},
					async content(event, trigger, player) {
						const pEvt = getCurrentPhaseEventObj(trigger);
						if (!pEvt) {
							return;
						}
						const map: WeakMap<object, Set<any>> = ((player as any)._diy_danlie_phaseUsedLost ??= new WeakMap());
						let set = map.get(pEvt);
						if (!set) {
							set = new Set();
							map.set(pEvt, set);
						}
						if (Array.isArray(trigger.cards) && trigger.cards.length) {
							for (const c of trigger.cards) {
								set.add(c);
							}
						} else if (trigger.card) {
							set.add(trigger.card);
						}
						const changed: Set<any> = ((player as any)._diy_danlie_changedPhases ??= new Set());
						changed.add(pEvt);
					},
				},
				trackMove: {
					trigger: {
						player: ["loseAfter", "gainAfter"],
						global: ["loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
					},
					silent: true,
					filter(event, player) {
						return _status.currentPhase === player;
					},
					async content(event, trigger, player) {
						const pEvt = getCurrentPhaseEventObj(trigger);
						if (!pEvt) {
							return;
						}
						const gained: Card[] = trigger.getg?.(player) ?? [];
						const lost: Card[] = trigger.getl?.(player)?.cards2 ?? [];
						if (gained.length > 0 || lost.length > 0) {
							const changed: Set<any> = ((player as any)._diy_danlie_changedPhases ??= new Set());
							changed.add(pEvt);
						}
						if (lost.length > 0 && !player.hasSkill("diy_danlie_disabled")) {
							const map: WeakMap<object, Set<any>> = ((player as any)._diy_danlie_phaseUsedLost ??= new WeakMap());
							let set = map.get(pEvt);
							if (!set) {
								set = new Set();
								map.set(pEvt, set);
							}
							for (const c of lost) {
								set.add(c);
							}
						}
					},
				},
				drawMinus: {
					trigger: {
						player: "phaseDrawBegin2",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						return !event.numFixed && !player.hasSkill("diy_danlie_disabled");
					},
					async content(event, trigger) {
						trigger.num = Math.max(0, trigger.num - 1);
					},
				},
				trigger: {
					audio: "diy_danlie",
					trigger: {
						player: [
							"phaseZhunbeiEnd",
							"phaseJudgeEnd",
							"phaseDrawEnd",
							"phaseUseEnd",
							"phaseDiscardEnd",
							"phaseJieshuEnd",
						],
					},
					forced: true,
					filter(event, player) {
						if (_status.currentPhase !== player || player.hasSkill("diy_danlie_disabled")) {
							return false;
						}
						const map: WeakMap<object, Set<any>> | undefined = (player as any)._diy_danlie_phaseUsedLost;
						const set = map?.get(event);
						return Boolean(set && set.size >= 2);
					},
					async content(event, trigger, player) {
						const changed: Set<any> = ((player as any)._diy_danlie_changedPhases ??= new Set());
						const x = changed.size;
						const optExtraDraw = "执行一个额外的摸牌阶段";
						const optCashOut = `摸${x}张牌并令【胆烈】本回合失效`;
						const phaseEvent = trigger.getParent("phase");
						const remainingUses =
							phaseEvent && Array.isArray(phaseEvent.phaseList)
								? phaseEvent.phaseList.slice((phaseEvent.num ?? 0) + 1).filter((p: string) => p === "phaseUse").length
								: 0;
						const res =
							(await player
								.chooseControl([optExtraDraw, optCashOut])
								.set("prompt", `胆烈：本阶段使用或失去了至少两张牌，选择一项（当前 X = ${x}）`)
								.set("ai", () => {
									if (remainingUses > 0 && x <= 3) {
										return optExtraDraw;
									}
									return optCashOut;
								})
								.forResult()) ?? {};
						if (res.control === optExtraDraw) {
							await player.phaseDraw();
						} else {
							if (x > 0 && player.isIn()) {
								await player.draw(x);
							}
							player.addTempSkill("diy_danlie_disabled");
						}
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_danlie_disabled: {
			charlotte: true,
		},
	},
	translate: {
		diy_wzlj_zhanghe: "张郃",
		diy_wzlj_zhangliao: "张辽",
		diy_wzlj_yujin: "于禁",
		diy_wzlj_xuhuang: "徐晃",
		diy_wzlj_yuejin: "乐进",
		diy_weigong: "围攻",
		diy_weigong_debuff: "围攻",
		diy_weigong_info:
			"出牌阶段限一次，你可以弃置一张牌并选择一名角色，令其执行前X项：1.摸牌阶段摸牌数-1（可叠加）；2.其他角色与其距离-1；3.清除X及已叠加的1、2项效果，然后令所有与其距离为1的角色视为对其使用一张【杀】。其获得【突围】至本回合结束（若在回合结束阶段发动，则在本次围攻结算期间生效）。（X为你选择该目标的次数，该角色对你造成伤害时X-1，X归零时清除已叠加的1、2项效果。）",
		diy_tuwei: "突围",
		diy_tuwei_info: "锁定技，你的其他技能失效且你的所有牌均视为【杀】；当你成为其他角色使用【杀】的目标后，你可以打出一张【杀】抵消之。",
		diy_zhiyan: "治严",
		diy_zhiyan_target: "治严",
		diy_zhiyan_draw: "治严",
		diy_zhiyan_end: "治严",
		diy_zhiyan_info:
			"锁定技，其他角色使用牌指定你为目标后，你弃置本技能本回合发动次数张牌（不足全弃），然后此牌结算完成后，你摸两张牌。每名角色的回合结束时，若你本回合发动过【治严】且本回合未受到过伤害，你可以弃置一张牌发动一次【围攻】。",
		diy_xiandeng: "先登",
		diy_xiandeng_info:
			"准备阶段，若你本局游戏以此法复制出牌阶段的次数小于2，你可以永久复制一个出牌阶段（至多拥有三个出牌阶段）；然后你可以重新分配本回合中间阶段（判定、摸牌、所有出牌、弃牌）的执行顺序（准备阶段固定最前，结束阶段固定最后）。",
		diy_danlie: "胆烈",
		diy_danlie_trigger: "胆烈",
		diy_danlie_info:
			"锁定技，你的摸牌阶段摸牌数-1；你回合内的每个阶段结束时，若你本阶段使用或失去过至少两张牌，你选择一项：1.执行一个额外的摸牌阶段；2.摸X张牌（X为你本回合获得或失去过牌的阶段数），然后此技能本回合失效。",
		diy_jieyue: "节钺",
		diy_jieyue_info:
			"出牌阶段每种类型限一次，你可以将一张手牌交给一名其他角色，若此牌为：基本牌，你回复1点体力，然后令其对你指定的一名合法目标使用一张【杀】；锦囊牌，你选择一种牌类型，令其弃置手牌中所有该类型的牌；装备牌，其收回装备区内的所有牌，然后你摸其手牌中装备牌数张牌。",
		diy_baozu: "保卒",
		diy_baozu_info:
			"每回合每名角色限一次，当与你距离为1的角色成为牌的目标后，若你们手牌数不同，你可以将你的手牌数调整至与其相同，或令其将手牌数调整至与你相同（至多摸五张或弃置五张）；若相同，你可以失去1点体力并发动一次【镇军】（弃置一名角色的X张牌，X为其手牌数减体力值且至少为1；若其中没有装备牌，你选择一项：1.你弃置一张牌；2.该角色摸X张牌）。",
		diy_tuxi: "突袭",
		diy_tuxi_info:
			"出牌阶段，你可以废除一个装备栏，获得一名本回合未以此法选择过的其他角色的一张牌和武将牌上的一个技能（限定技、锁定技、主公技、觉醒技除外），其失去此技能且你的【突袭】失效，直至你回合结束或你下一次造成伤害后。",
		diy_zhenjin: "震津",
		diy_zhenjin_deal: "震津",
		diy_zhenjin_extraUse: "震津",
		diy_zhenjin_damaged: "震津",
		diy_zhenjin_nolimit: "震津不计次",
		diy_zhenjin_info:
			"锁定技，你本局游戏每次造成伤害后，获得一个“震津”标记。当标记数达到2的倍数时，恢复一个装备栏；达到3的倍数时，你使用的下一张伤害牌额外结算一次。你受到伤害后，若你有“震津”标记，移去一个标记并摸一张牌，此牌不计入使用次数。",
		diy_qiaobian: "巧变",
		diy_qiaobian_draw: "巧变②（增减技能摸牌）",
		diy_qiaobian_info:
			"锁定技，①你受到伤害或每轮开始时，你可以恢复武将牌上一个已失去的技能或复原武将牌，此选项不会因“周旋”的影响而失去。②你失去或获得技能时，你摸一张牌。",
		diy_zhouxuan: "周旋",
		diy_zhouxuan_info:
			"你需要使用牌时，你可以失去一个技能，视为使用一张基本牌或普通锦囊牌，此牌无距离次数限制且不能被抵消。（每种牌名每回合限一次，【无懈可击】除外）",
		diy_congjun: "从军",
		diy_congjun_info:
			"一名角色的回合开始时，你可以弃置一张牌，获得其武将牌上一个非出牌阶段专属的技能，若如此做，“从军”失效至你失去该技能，本回合结束时，其可令你失去此技能。（若获得觉醒技、限定技、主公技，你无法使用该技能）",
	},
};
