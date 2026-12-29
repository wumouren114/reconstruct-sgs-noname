import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

const ZHENJI_LOCKED_POOL = [
	"diy_wwqm_chouhai",
	"diy_wwqm_benghuai",
	"diy_wwqm_bihun",
	"diy_wwqm_dushi",
	"diy_wwqm_chanyuan",
	"diy_wwqm_wumou",
];

const ZHENJI_LIMITED_POOL = [
	"diy_wwqm_luanwu",
	"diy_wwqm_qimou",
	"diy_wwqm_zhenji_fencheng",
	"diy_wwqm_yeyan",
	"diy_wwqm_mengshi",
	"diy_wwqm_zhizhe",
];

async function checkWeimuFourSuits(player: Player): Promise<void> {
	if (!player.isIn()) {
		return;
	}
	const mu: Card[] = player.getExpansions("diy_wwqm_weimu");
	const suits = ["spade", "heart", "club", "diamond"];
	if (!suits.every(s => mu.some(c => get.suit(c) === s))) {
		return;
	}
	let chosen: Card[] = [];
	if (mu.length === 4) {
		chosen = mu.slice();
	} else {
		const res =
			(await player
				.chooseCardButton({
					prompt: "帷幕：集齐四种花色，请选择每种花色各一张“幕”获得（不计入手牌上限）",
					cards: mu,
					select: 4,
					forced: true,
					filterButton(button) {
						const s = get.suit(button.link);
						if (!s) {
							return false;
						}
						return !ui.selected.buttons.some((b: any) => get.suit(b.link) === s);
					},
					ai(button) {
						const c: Card = button.link;
						let sc = get.value(c, player);
						if (["tao", "jiu", "wuxie", "sha"].includes(c.name)) {
							sc += 3;
						}
						if (get.color(c) === "black" && (get.number(c) || 0) >= 9) {
							sc += 1.5;
						}
						return sc;
					},
				})
				.forResult()) ?? {};
		if (res.bool && res.links?.length === 4) {
			chosen = res.links.slice();
		} else {
			chosen = suits.map(s => mu.find(c => get.suit(c) === s)!).filter(Boolean);
		}
	}
	if (chosen.length) {
		const gainEvt = player.gain(chosen, "gain2");
		gainEvt.gaintag.add("diy_wwqm_weimu_ignore");
		await gainEvt;
	}
}

function getOtherSkillSource(event: any, player: Player): Player | null {
	let cur = event.getParent?.();
	for (let depth = 0; depth < 6 && cur; depth++) {
		if (["useCard", "respond", "judge"].includes(cur.name)) {
			return null;
		}
		if (cur.skill && lib.skill[cur.skill] && cur.skill !== "diy_wwqm_weimu") {
			const src: Player | undefined = event.source || cur.player;
			if (src && src !== player && src.isIn()) {
				return src;
			}
			return null;
		}
		cur = cur.getParent?.();
	}
	return null;
}

export const wwqmPack: PackBundle = {
	sortKey: "reconstruct_sgs_wwqm",
	sortName: "帷幄奇谋",
	character: {
		diy_wwqm_liru: {
			sex: "male",
			group: "qun",
			hp: 3,
			skills: ["diy_wwqm_juece", "diy_wwqm_mieji", "diy_wwqm_fencheng"],
			img: "extension/reconstruct_sgs/image/character/diy_wwqm_liru.webp",
		},
		diy_wwqm_jiaxu: {
			sex: "male",
			group: "qun",
			hp: 3,
			skills: ["diy_wwqm_weimu", "diy_wwqm_jianshu", "diy_wwqm_zhenji"],
			img: "extension/reconstruct_sgs/image/character/diy_wwqm_jiaxu.webp",
		},
		diy_wwqm_fazheng: {
			sex: "male",
			group: "shu",
			hp: 3,
			skills: ["diy_wwqm_dingjun", "diy_wwqm_baoen", "diy_wwqm_jiyuan"],
			img: "extension/reconstruct_sgs/image/character/diy_wwqm_fazheng.webp",
		},
	},
	characterTitle: {
		diy_wwqm_liru: "火锁洛阳",
		diy_wwqm_jiaxu: "毒士",
		diy_wwqm_fazheng: "翼赞定军",
	},
	skill: {
		// ================= 全局「连接牌」底层机制 =================
		_diy_wwqm_linked_sync: {
			charlotte: true,
			trigger: {
				global: ["gainAfter", "equipAfter"],
			},
			silent: true,
			filter(event) {
				const cards: Card[] = event.cards ?? (event.card ? [event.card] : []);
				return cards.some(c => Boolean(c.storage?.diy_wwqm_linked));
			},
			async content(event, trigger) {
				const owner: Player | undefined = trigger.player;
				if (!owner?.isIn()) {
					return;
				}
				const cards: Card[] = trigger.cards ?? (trigger.card ? [trigger.card] : []);
				const linked = cards.filter(c => Boolean(c.storage?.diy_wwqm_linked));
				if (linked.length) {
					owner.addGaintag(linked, "diy_wwqm_linked");
				}
			},
		},
		_diy_wwqm_linked_detonate: {
			charlotte: true,
			trigger: {
				global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter"],
			},
			forced: true,
			popup: false,
			filter(event) {
				if (_status._diyLinkedTriggering) {
					return false;
				}
				const raw: Card[] = [];
				if (Array.isArray(event.cards)) {
					raw.push(...event.cards);
				}
				for (const p of game.players) {
					const lCards: Card[] = event.getl?.(p)?.cards2 ?? [];
					raw.push(...lCards);
				}
				return raw.some(c => Boolean(c.storage?.diy_wwqm_linked) && get.position(c, true) === "d");
			},
			async content(event, trigger) {
				if (_status._diyLinkedTriggering) {
					return;
				}
				const raw: Card[] = [];
				if (Array.isArray(trigger.cards)) {
					raw.push(...trigger.cards);
				}
				for (const p of game.players) {
					const lCards: Card[] = trigger.getl?.(p)?.cards2 ?? [];
					raw.push(...lCards);
				}
				const triggered = Array.from(new Set(raw)).filter(
					c => Boolean(c.storage?.diy_wwqm_linked) && get.position(c, true) === "d"
				);
				if (!triggered.length) {
					return;
				}
				_status._diyLinkedTriggering = true;
				try {
					// 1. 先清除触发牌上的「连」标记
					for (const c of triggered) {
						delete c.storage.diy_wwqm_linked;
					}
					// 2. 扫描全场存活角色 hej 及武将牌前 x 区域中剩余带「连」标记的牌，先统一清标（彻底防递归死循环）
					const byOwner: { owner: Player; cards: Card[] }[] = [];
					for (const p of game.filterPlayer()) {
						const pLinked = p.getCards("hejx", c => Boolean(c.storage?.diy_wwqm_linked));
						if (pLinked.length) {
							for (const c of pLinked) {
								delete c.storage.diy_wwqm_linked;
							}
							p.removeGaintag("diy_wwqm_linked", pLinked);
							p.removeGaintag("diy_wwqm_linked_exile", pLinked);
							byOwner.push({ owner: p, cards: pLinked });
						}
					}
					// 3. 按座位顺序将所有其余被连接的牌置入弃牌堆（正常触发【绝策】【连营】等失去手牌事件）
					if (byOwner.length) {
						game.log("【连】牌引爆！场上其余所有被连接的牌均置入弃牌堆");
						for (const entry of byOwner) {
							if (entry.owner.isIn()) {
								const stillOwned = entry.cards.filter(c => entry.owner.getCards("hejx").includes(c));
								if (stillOwned.length) {
									await entry.owner.loseToDiscardpile({ cards: stillOwned });
								}
							}
						}
					}
				} finally {
					_status._diyLinkedTriggering = false;
				}
			},
		},
		_diy_wwqm_linked_gain: {
			charlotte: true,
			trigger: {
				global: "gainAfter",
			},
			forced: true,
			popup: false,
			filter(event) {
				if (_status._diyLinkedTriggering) {
					return false;
				}
				const gainer: Player | undefined = event.player;
				if (!gainer?.isIn()) {
					return false;
				}
				const cards: Card[] = Array.isArray(event.cards) ? event.cards : [];
				if (!cards.some(c => Boolean(c.storage?.diy_wwqm_linked))) {
					return false;
				}
				// 仅当获得的是另一名角色区域内的连接牌时触发连锁获得
				const fromOther = game.hasPlayer(p => p !== gainer && (event.getl?.(p)?.cards2 ?? []).some((c: Card) => Boolean(c.storage?.diy_wwqm_linked)));
				if (!fromOther) {
					return false;
				}
				return game.hasPlayer(p => p !== gainer && p.hasCards("hej", c => Boolean(c.storage?.diy_wwqm_linked)));
			},
			async content(event, trigger) {
				if (_status._diyLinkedTriggering) {
					return;
				}
				const gainer: Player | undefined = trigger.player;
				if (!gainer?.isIn()) {
					return;
				}
				_status._diyLinkedTriggering = true;
				try {
					const byOwner: { owner: Player; cards: Card[] }[] = [];
					for (const p of game.filterPlayer()) {
						if (p === gainer) {
							continue;
						}
						const pLinked = p.getCards("hej", c => Boolean(c.storage?.diy_wwqm_linked));
						if (pLinked.length) {
							byOwner.push({ owner: p, cards: pLinked });
						}
					}
					if (byOwner.length) {
						game.log("【连】牌连锁转移！", gainer, "一并获得场上其余所有被连接的牌");
						for (const entry of byOwner) {
							if (!entry.owner.isIn() || !gainer.isIn()) {
								continue;
							}
							const stillOwned = entry.cards.filter(c => entry.owner.getCards("hej").includes(c));
							if (stillOwned.length) {
								await gainer.gain(stillOwned, entry.owner, "giveAuto");
								const gainedInHand = stillOwned.filter(c => gainer.getCards("h").includes(c));
								if (gainedInHand.length) {
									gainer.addGaintag(gainedInHand, "diy_wwqm_linked");
								}
							}
						}
					}
				} finally {
					_status._diyLinkedTriggering = false;
				}
			},
		},
		_diy_wwqm_linked_expand: {
			charlotte: true,
			trigger: {
				global: ["addToExpansionAfter", "loseToSpecialAfter"],
			},
			forced: true,
			popup: false,
			filter(event) {
				if (_status._diyLinkedTriggering) {
					return false;
				}
				const cards: Card[] = Array.isArray(event.cards) ? event.cards : [];
				return cards.some(c => Boolean(c.storage?.diy_wwqm_linked));
			},
			async content(event, trigger) {
				if (_status._diyLinkedTriggering) {
					return;
				}
				const raw: Card[] = Array.isArray(trigger.cards) ? trigger.cards : [];
				const triggered = raw.filter(c => Boolean(c.storage?.diy_wwqm_linked));
				if (!triggered.length) {
					return;
				}
				_status._diyLinkedTriggering = true;
				try {
					const byOwner: { owner: Player; cards: Card[] }[] = [];
					for (const p of game.filterPlayer()) {
						const pLinked = p.getCards("hej", c => Boolean(c.storage?.diy_wwqm_linked) && !triggered.includes(c));
						if (pLinked.length) {
							byOwner.push({ owner: p, cards: pLinked });
						}
					}
					const targetOwner: Player | undefined = trigger.player;
					if (byOwner.length && targetOwner?.isIn()) {
						const gaintags: string[] = Array.isArray(trigger.gaintag)
							? trigger.gaintag.slice()
							: trigger.gaintag
								? [trigger.gaintag]
								: [];
						// 计数/消耗型或永久封存型武将牌前标记（钟会权/谋徐盛疑城/孙权业/黄忠矢/李密敕/马谡兵/黄月英机巧）：
						// 其余连接牌一并移出游戏挂独立标记「连(移出)」，不计入其专属标记数；待任一连接牌进弃牌堆或该武将阵亡时一并入弃牌堆清标。
						// 陆逊【谦逊】、张飞【嗔怒】、贾诩【帷幕】等直接收回型武将则保留原标记正常收回，且牌上仍保留「连」标记。
						const EXILE_ONLY_TAGS = new Set([
							"diy_cwwz_quanji",
							"diy_jbhc_yicheng",
							"diy_sftx_tongye",
							"diy_whxh_beishi",
							"diy_xiaoshan",
							"diy_chi",
							"diy_jhbf_tanbing",
							"diy_jiqiao",
						]);
						const isExileOnly = gaintags.some(t => EXILE_ONLY_TAGS.has(t));
						game.log(
							isExileOnly
								? "【连】牌连锁移出游戏！场上其余被连接的牌一并暂存移出（不计作该武将专属标记牌）"
								: "【连】牌连锁置入武将牌前！场上其余所有被连接的牌一并移入"
						);
						for (const entry of byOwner) {
							if (!entry.owner.isIn()) {
								continue;
							}
							const stillOwned = entry.cards.filter(c => entry.owner.getCards("hej").includes(c));
							if (!stillOwned.length) {
								continue;
							}
							if (trigger.name === "loseToSpecial" && typeof targetOwner.loseToSpecial === "function") {
								await targetOwner.loseToSpecial(stillOwned, trigger.special, entry.owner);
							} else {
								const next = targetOwner.addToExpansion(stillOwned, entry.owner, "giveAuto");
								if (isExileOnly) {
									next.gaintag.add("diy_wwqm_linked_exile");
								} else {
									for (const tag of gaintags) {
										next.gaintag.add(tag);
									}
								}
								next.gaintag.add("diy_wwqm_linked");
								await next;
							}
						}
					}
				} finally {
					_status._diyLinkedTriggering = false;
				}
			},
		},

		// ================= 李儒 =================
		diy_wwqm_juece: {
			audio: "juece",
			group: ["diy_wwqm_juece_draw", "diy_wwqm_juece_dmg"],
			subSkill: {
				draw: {
					audio: "juece",
					trigger: {
						global: ["loseAfter", "loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						if (player !== _status.currentPhase) {
							return false;
						}
						return game.hasPlayer(p => {
							const evt = event.getl?.(p);
							return Boolean(evt?.hs?.length && p.countCards("h") === 0);
						});
					},
					async content(event, trigger, player) {
						const count = game.countPlayer(p => {
							const evt = trigger.getl?.(p);
							return Boolean(evt?.hs?.length && p.countCards("h") === 0);
						});
						if (count > 0 && player.isIn()) {
							await player.draw(count);
						}
					},
				},
				dmg: {
					audio: "juece",
					trigger: {
						player: "phaseJieshuBegin",
					},
					filter() {
						return game.hasPlayer(t => t.countCards("h") === 0);
					},
					async cost(event, trigger, player) {
						event.result = await player
							.chooseTarget({
								prompt: "绝策：你可以对一名没有手牌的角色造成1点伤害",
								filterTarget(card, p, target) {
									return target.countCards("h") === 0;
								},
								ai(target) {
									if (target === player || get.attitude(player, target) >= 0) {
										return 0;
									}
									return get.damageEffect(target, player, player);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						if (target?.isIn()) {
							await target.damage(1, player);
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_wwqm_mieji: {
			audio: "mieji",
			zhuanhuanji: true,
			mark: true,
			marktext: "☯",
			intro: {
				content(storage, player) {
					const isYin = Boolean(storage);
					const c = player.storage.diy_wwqm_mieji_count ?? { yang: isYin ? 0 : 1, yin: isYin ? 1 : 0 };
					return isYin
						? `当前状态：阴（本回合经历阴=${c.yin}，阳=${c.yang}）——横置至多${Math.max(1, c.yin)}名角色并弃置${Math.max(1, c.yin)}张牌`
						: `当前状态：阳（本回合经历阳=${c.yang}，阴=${c.yin}）——摸两张牌并连接场上至多两张牌`;
				},
			},
			trigger: {
				player: "useCard",
			},
			filter(event, player) {
				return player === _status.currentPhase;
			},
			check(event, player) {
				const isYin = Boolean(player.storage.diy_wwqm_mieji);
				if (!isYin) {
					// 阳：白摸2牌+连牌，几乎必发
					return true;
				}
				const count = player.storage.diy_wwqm_mieji_count ?? { yang: 0, yin: 1 };
				const x = Math.max(1, count.yin || 1);
				// 阴：手牌充裕，或刚好能借弃牌空手触发【绝策】摸1，或准备开【焚城】前横置敌方
				if (player.countCards("he") >= x + 1) {
					return true;
				}
				if (player.countCards("h") > 0 && player.countCards("h") <= x) {
					return true;
				}
				return !player.storage.diy_wwqm_fencheng_used && game.hasPlayer(p => p !== player && !p.isLinked() && get.attitude(player, p) < 0);
			},
			prompt2(event, player) {
				const isYin = Boolean(player.storage.diy_wwqm_mieji);
				const count = player.storage.diy_wwqm_mieji_count ?? { yang: isYin ? 0 : 1, yin: isYin ? 1 : 0 };
				if (!isYin) {
					return "阳：摸两张牌并连接场上至多两张牌";
				}
				const x = Math.max(1, count.yin || 1);
				return `阴：横置至多${x}名角色并弃置${x}张牌（不足全弃）`;
			},
			async content(event, trigger, player) {
				const isYin = Boolean(player.storage.diy_wwqm_mieji);
				if (!player.storage.diy_wwqm_mieji_count) {
					player.storage.diy_wwqm_mieji_count = isYin ? { yang: 0, yin: 1 } : { yang: 1, yin: 0 };
				}
				const count: { yang: number; yin: number } = player.storage.diy_wwqm_mieji_count;

				if (!isYin) {
					// 阳：摸2牌并连接场上至多2张牌
					await player.draw(2);
					for (let step = 0; step < 2; step++) {
						if (!player.isIn()) {
							break;
						}
						const hasUnlinked = game.hasPlayer(p => p.hasCards("he", c => !c.storage?.diy_wwqm_linked));
						if (!hasUnlinked) {
							break;
						}
						const tRes = await player
							.chooseTarget({
								prompt: `灭计（阳）：选择一名角色连接其一张牌（第${step + 1}/2张，可取消）`,
								filterTarget(card, p, target) {
									return target.hasCards("he", c => !c.storage?.diy_wwqm_linked);
								},
								ai(target) {
									const hasEnemy = game.hasPlayer(e => e !== player && get.attitude(player, e) < 0 && e.hasCards("he", c => !c.storage?.diy_wwqm_linked));
									if (step === 0 && target === player && hasEnemy && player.countCards("h") >= 2) {
										return 4;
									}
									if (target !== player && get.attitude(player, target) < 0) {
										return 6 + target.countCards("e") * 2;
									}
									return 0;
								},
							})
							.forResult();
						if (!tRes?.bool || !tRes.targets?.length) {
							break;
						}
						const target = tRes.targets[0];
						const cRes = await player
							.choosePlayerCard({
								target,
								position: "he",
								forced: true,
								prompt: `灭计：选择${get.translation(target)}的一张牌贴上“连”标记`,
								filterButton(button) {
									return !button.link.storage?.diy_wwqm_linked;
								},
								ai(button) {
									const c: Card = button.link;
									if (target === player) {
										return 8 - get.value(c, player);
									}
									return get.position(c) === "e" ? get.value(c, target) + 3 : 6;
								},
							})
							.forResult();
						const picked: Card | undefined = cRes?.cards?.[0] ?? cRes?.links?.[0];
						if (picked) {
							picked.storage = picked.storage || {};
							picked.storage.diy_wwqm_linked = true;
							target.addGaintag([picked], "diy_wwqm_linked");
							game.log(player, "连接了", target, "的一张牌");
						}
					}
					player.changeZhuanhuanji("diy_wwqm_mieji");
					count.yin = (count.yin || 0) + 1;
				} else {
					// 阴：横置至多 X 名角色（可取消不横置），然后弃置 X 张牌（不足全弃）
					const x = Math.max(1, count.yin || 1);
					if (game.hasPlayer(p => !p.isLinked())) {
						const lRes = await player
							.chooseTarget({
								prompt: `灭计（阴）：你可以横置至多${x}名角色（可取消不横置）`,
								selectTarget: [1, x],
								filterTarget(card, p, target) {
									return !target.isLinked();
								},
								ai(target) {
									if (target === player || get.attitude(player, target) >= 0) {
										return 0;
									}
									return -get.attitude(player, target);
								},
							})
							.forResult();
						if (lRes?.bool && lRes.targets?.length) {
							for (const t of lRes.targets.slice().sortBySeat(player)) {
								if (t.isIn() && !t.isLinked()) {
									await t.link(true);
								}
							}
						}
					}
					const discardNum = Math.min(x, player.countDiscardableCards(player, "he"));
					if (discardNum > 0 && player.isIn()) {
						await player.chooseToDiscard({
							prompt: `灭计（阴）：弃置${discardNum}张牌`,
							position: "he",
							selectCard: discardNum,
							forced: true,
							ai(card) {
								// 若有自己连上的牌可趁机主动引爆全场连牌
								if (card.storage?.diy_wwqm_linked && game.hasPlayer(e => e !== player && get.attitude(player, e) < 0 && e.hasCards("he", c => Boolean(c.storage?.diy_wwqm_linked)))) {
									return 15 - get.value(card, player);
								}
								return 7 - get.value(card, player);
							},
						});
					}
					player.changeZhuanhuanji("diy_wwqm_mieji");
					count.yang = (count.yang || 0) + 1;
				}
			},
			group: ["diy_wwqm_mieji_phaseInit"],
			subSkill: {
				phaseInit: {
					trigger: {
						player: "phaseBegin",
					},
					silent: true,
					async content(event, trigger, player) {
						const isYin = Boolean(player.storage.diy_wwqm_mieji);
						player.storage.diy_wwqm_mieji_count = isYin ? { yang: 0, yin: 1 } : { yang: 1, yin: 0 };
					},
				},
			},
			ai: {
				threaten: 2,
			},
		},
		diy_wwqm_fencheng: {
			audio: "fencheng",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			enable: "phaseUse",
			filterTarget: lib.filter.notMe,
			prompt: "限定技：选择起始目标，令从其起的所有其他角色依次选择连接至多X张牌并弃1牌，或受2点火焰伤害",
			async content(event, trigger, player) {
				player.awakenSkill("diy_wwqm_fencheng");
				player.storage.diy_wwqm_fencheng_used = true;
				const curState = player.storage.diy_wwqm_mieji ? "yin" : "yang";
				const x = Math.max(1, player.storage.diy_wwqm_mieji_count?.[curState] ?? 1);
				const startTarget: Player = event.target;
				const ordered = game.filterPlayer(p => p !== player).sortBySeat(startTarget);

				for (const t of ordered) {
					if (!t.isIn()) {
						continue;
					}
					if (t.countDiscardableCards(t, "he") === 0) {
						await t.damage(2, "fire", player);
						continue;
					}
					const unlinked = t.getCards("he", c => !c.storage?.diy_wwqm_linked);
					const linkCount = Math.min(x, unlinked.length);
					const opt1 = linkCount > 0 ? `连接${linkCount}张牌并弃置1张牌` : "弃置1张牌";
					const opt2 = "受到2点火焰伤害";
					const cRes = await t
						.chooseControl([opt1, opt2])
						.set("prompt", `焚城（X=${x}）：选择一项执行`)
						.set("ai", () => {
							if (t.hp <= 2 || t.isLinked()) {
								return opt1;
							}
							if (linkCount >= 3 && t.countCards("he") >= 4) {
								return opt2;
							}
							return opt1;
						})
						.forResult();
					if (cRes?.control === opt1) {
						if (linkCount > 0) {
							const lRes = await t
								.chooseCard({
									prompt: `焚城：选择${linkCount}张牌贴上“连”标记`,
									position: "he",
									selectCard: linkCount,
									forced: true,
									filterCard(card) {
										return !card.storage?.diy_wwqm_linked;
									},
									ai(card) {
										return 7 - get.value(card, t);
									},
								})
								.forResult();
							const toLink: Card[] = lRes?.bool && lRes.cards?.length ? lRes.cards : unlinked.slice(0, linkCount);
							for (const c of toLink) {
								c.storage = c.storage || {};
								c.storage.diy_wwqm_linked = true;
							}
							t.addGaintag(toLink, "diy_wwqm_linked");
						}
						if (t.isIn() && t.countDiscardableCards(t, "he") > 0) {
							await t.chooseToDiscard({
								prompt: "焚城：弃置一张牌（若弃置带“连”标记的牌将引爆全场连接牌）",
								position: "he",
								selectCard: 1,
								forced: true,
								ai(card) {
									// 尽量避免弃掉带“连”标记的牌以防把队友/自己其余连牌一并炸光
									if (card.storage?.diy_wwqm_linked) {
										return 2 - get.value(card, t);
									}
									return 8 - get.value(card, t);
								},
							});
						}
					} else {
						await t.damage(2, "fire", player);
					}
				}
			},
			ai: {
				order: 3,
				result: {
					target(player, target) {
						const enemies = game.filterPlayer(p => p !== player && get.attitude(player, p) < 0);
						const allies = game.filterPlayer(p => p !== player && get.attitude(player, p) > 0);
						if (!enemies.length) {
							return 0;
						}
						const linkedEnemies = enemies.filter(e => e.isLinked()).length;
						const curState = player.storage.diy_wwqm_mieji ? "yin" : "yang";
						const x = player.storage.diy_wwqm_mieji_count?.[curState] ?? 1;
						const hasLinkedPool = game.hasPlayer(p => p.hasCards("he", c => Boolean(c.storage?.diy_wwqm_linked)));
						const worth = linkedEnemies >= 2 || (x >= 2 && hasLinkedPool) || enemies.some(e => e.hp <= 2 && e.countCards("he") <= 1);
						if (!worth || allies.some(a => a.hp <= 2 && a.countCards("he") === 0)) {
							return 0;
						}
						return get.attitude(player, target) < 0 ? -3 : 0;
					},
				},
				threaten: 2,
			},
		},

		// ================= 贾诩 =================
		diy_wwqm_weimu: {
			audio: "weimu",
			locked: true,
			marktext: "幕",
			intro: {
				name: "幕",
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
			},
			mod: {
				targetEnabled(card, player, target) {
					if (!target || player === target) {
						return;
					}
					const suit = get.suit(card, player);
					if (!suit) {
						return;
					}
					const muSuits = target.getExpansions("diy_wwqm_weimu").map((c: Card) => get.suit(c));
					if (muSuits.includes(suit)) {
						return false;
					}
				},
				ignoredHandcard(card) {
					if (card?.hasGaintag?.("diy_wwqm_weimu_ignore")) {
						return true;
					}
				},
			},
			group: ["diy_wwqm_weimu_collect", "diy_wwqm_weimu_cancel", "diy_wwqm_weimu_clear"],
			subSkill: {
				collect: {
					audio: "weimu",
					trigger: {
						global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						if (player.storage._diy_weimu_turn_done) {
							return false;
						}
						const raw: Card[] = [];
						if (Array.isArray(event.cards)) {
							raw.push(...event.cards);
						}
						for (const p of game.players) {
							raw.push(...(event.getl?.(p)?.cards2 ?? []));
						}
						return raw.some(c => c && get.position(c, true) === "d");
					},
					async content(event, trigger, player) {
						if (player.storage._diy_weimu_turn_done) {
							return;
						}
						const raw: Card[] = [];
						if (Array.isArray(trigger.cards)) {
							raw.push(...trigger.cards);
						}
						for (const p of game.players) {
							raw.push(...(trigger.getl?.(p)?.cards2 ?? []));
						}
						const first = raw.find(c => c && get.position(c, true) === "d");
						if (!first) {
							return;
						}
						player.storage._diy_weimu_turn_done = true;
						const next = player.addToExpansion(first, "gain2");
						next.gaintag.add("diy_wwqm_weimu");
						await next;
						await checkWeimuFourSuits(player);
					},
				},
				cancel: {
					audio: "weimu",
					trigger: {
						player: ["damageBegin2", "loseHpBefore", "discardBefore", "turnOverBefore", "linkBefore"],
					},
					direct: true,
					filter(event, player) {
						if (event._diyWeimuChecked) {
							return false;
						}
						if (!player.getExpansions("diy_wwqm_weimu").length) {
							return false;
						}
						return Boolean(getOtherSkillSource(event, player));
					},
					async content(event, trigger, player) {
						trigger._diyWeimuChecked = true;
						const source = getOtherSkillSource(trigger, player);
						const mu: Card[] = player.getExpansions("diy_wwqm_weimu");
						if (!source || !mu.length) {
							return;
						}
						const isNegative =
							trigger.name === "damage" ||
							trigger.name === "loseHp" ||
							trigger.name === "discard" ||
							(trigger.name === "turnOver" && !player.isTurnedOver()) ||
							(trigger.name === "link" && !player.isLinked());
						const isEnemy = get.attitude(player, source) < 0;
						const suitCounts: Record<string, number> = {};
						for (const c of mu) {
							const s = get.suit(c);
							if (s) {
								suitCounts[s] = (suitCounts[s] ?? 0) + 1;
							}
						}
						const res =
							(await player
								.chooseCardButton({
									prompt: `帷幕：是否将一张“幕”交给${get.translation(source)}以取消其技能效果？`,
									cards: mu,
									select: 1,
									ai(button) {
										if (!isNegative || !isEnemy) {
											return 0;
										}
										const c: Card = button.link;
										const s = get.suit(c);
										// 优先交出重复花色或低价值的“幕”
										const dupBonus = s && (suitCounts[s] ?? 0) >= 2 ? 6 : 0;
										return 7 + dupBonus - get.value(c, source) * 0.6;
									},
								})
								.forResult()) ?? {};
						if (res.bool && res.links?.length) {
							player.logSkill("diy_wwqm_weimu", source);
							await source.gain(res.links[0], player, "give");
							trigger.cancel();
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage._diy_weimu_turn_done;
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_wwqm_jianshu: {
			audio: "jianshu",
			enable: "phaseUse",
			usable: 1,
			position: "h",
			selectCard: 1,
			filterCard(card) {
				return get.color(card) === "black";
			},
			discard: false,
			lose: false,
			delay: false,
			selectTarget: 2,
			multitarget: true,
			multiline: true,
			targetprompt: ["获得黑牌", "拼点目标"],
			filter(event, player) {
				if (!player.hasCards("h", c => get.color(c) === "black")) {
					return false;
				}
				const others = game.filterPlayer(p => p !== player);
				return others.length >= 2 && others.some(p => p.countCards("h") > 0);
			},
			filterTarget(card, player, target) {
				if (target === player) {
					return false;
				}
				if (ui.selected.targets.length === 1 && target.countCards("h") === 0) {
					return false;
				}
				return true;
			},
			check(card) {
				const player = get.player();
				// 优先拿低价值黑牌发动间书
				return 7 - get.value(card, player);
			},
			async content(event, trigger, player) {
				const [t1, t2] = event.targets as Player[];
				if (!t1?.isIn() || !t2?.isIn()) {
					return;
				}
				const deadBefore = game.dead.length;
				await t1.gain(event.cards, player, "give");
				if (t1.isIn() && t2.isIn() && t1.canCompare(t2)) {
					const pindian = (await t1.chooseToCompare(t2).forResult()) ?? {};
					if (pindian.winner) {
						const winner: Player = pindian.winner;
						const loser: Player = winner === t1 ? t2 : t1;
						if (winner.isIn() && winner.countDiscardableCards(winner, "he") > 0) {
							const pool = winner.getCards("he", c => lib.filter.cardDiscardable(c, winner, "diy_wwqm_jianshu"));
							if (pool.length) {
								const randCard = pool[Math.floor(Math.random() * pool.length)];
								await winner.discard(randCard);
							}
						}
						if (loser.isIn()) {
							await loser.loseHp(1);
						}
					} else {
						for (const p of [t1, t2].sortBySeat(player)) {
							if (p.isIn()) {
								await p.loseHp(1);
							}
						}
					}
				}
				if (player.isIn() && (game.dead.length > deadBefore || !t1.isIn() || !t2.isIn())) {
					player.getStat().skill.diy_wwqm_jianshu = 0;
					game.log(player, "的【间书】视为未发动过！");
				}
			},
			ai: {
				order: 7.5,
				result: {
					target(player, target) {
						const att = get.attitude(player, target);
						if (ui.selected.targets.length === 0) {
							// 第 1 目标：优先选敌方（尤其残血）或有大点可压敌方的队友
							if (att < 0) {
								return -2 - (target.hp <= 1 ? 2 : 0);
							}
							return 0;
						}
						// 第 2 目标：必选敌方（尤其 1 血残血搏击杀重置）
						if (att < 0) {
							return -3 - (target.hp <= 1 ? 3 : 0);
						}
						return 0;
					},
				},
				threaten: 1.8,
			},
		},
		diy_wwqm_zhenji: {
			audio: "wansha",
			limited: true,
			skillAnimation: true,
			animationColor: "gray",
			derivation: [...ZHENJI_LOCKED_POOL, ...ZHENJI_LIMITED_POOL],
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				return player.isDamaged() && Boolean(event.player?.isIn());
			},
			check(event, player) {
				const target = event.player;
				if (!target) {
					return false;
				}
				// 己方残血核心需要爆发，或在敌方回合诱惑/保底摸 2 置 2 幕
				if (get.attitude(player, target) > 0 && (target.hp <= 2 || player.hp <= 1)) {
					return true;
				}
				if (get.attitude(player, target) < 0 && (player.hp <= 2 || player.countCards("h") <= 2)) {
					return true;
				}
				return false;
			},
			prompt2(event) {
				return `限定技：令${get.translation(event.player)}选择是否接受契约（接受则自选1个负面锁定技与1个限定技；拒绝则你摸2张牌并置2张“幕”）`;
			},
			async content(event, trigger, player) {
				const target: Player = trigger.player;
				player.awakenSkill("diy_wwqm_zhenji");
				if (!target?.isIn()) {
					return;
				}
				const res =
					(await target
						.chooseBool(
							`鸩计：是否接受${get.translation(player)}的契约？（自选获得1个负面锁定技与1个强力限定技；若拒绝，贾诩摸2张牌并置2张“幕”）`
						)
						.set("ai", () => {
							// 队友或自身局势危急/残血想搏限定技爆发时倾向接受；否则满状态敌方权衡是否放贾诩摸2置2幕
							if (get.attitude(target, player) > 0) {
								return true;
							}
							if (target.hp <= 2) {
								return true;
							}
							return target.countCards("h") <= 2;
						})
						.forResult()) ?? {};

				if (res.bool) {
					// 1. 负面锁定技三选一
					const availLocked = ZHENJI_LOCKED_POOL.filter(s => !target.hasSkill(s));
					if (availLocked.length) {
						const locked3 = availLocked
							.slice()
							.sort(() => Math.random() - 0.5)
							.slice(0, 3);
						const dialog1 = ui.create.dialog("鸩计：选择一个负面锁定技获得");
						for (const s of locked3) {
							dialog1.addText(`【${get.translation(s)}】：${get.translation(`${s}_info`)}`);
						}
						const lRes =
							(await target
								.chooseControl(locked3)
								.set("dialog", dialog1)
								.set("ai", () => {
									// 尽量避开当前最致命的负面技
									const scoreLocked = (s: string): number => {
										if (s === "diy_wwqm_chanyuan" && target.hp <= 2) return -10;
										if (s === "diy_wwqm_bihun" && target.countCards("h") >= target.maxHp) return -8;
										if (s === "diy_wwqm_benghuai" && target.isMaxHp()) return -6;
										if (s === "diy_wwqm_dushi" && target.hp <= 2) return -7;
										if (s === "diy_wwqm_chouhai" && target.countCards("h") <= 1) return -5;
										return 1;
									};
									return locked3.slice().sort((a, b) => scoreLocked(b) - scoreLocked(a))[0];
								})
								.forResult()) ?? {};
						const chosenLocked = lRes.control && locked3.includes(lRes.control) ? lRes.control : locked3[0];
						await target.addSkillLog(chosenLocked);
					}
					// 2. 限定技三选一
					const availLimited = ZHENJI_LIMITED_POOL.filter(s => !target.hasSkill(s));
					if (availLimited.length && target.isIn()) {
						const limited3 = availLimited
							.slice()
							.sort(() => Math.random() - 0.5)
							.slice(0, 3);
						const dialog2 = ui.create.dialog("鸩计：选择一个限定技获得");
						for (const s of limited3) {
							dialog2.addText(`【${get.translation(s)}】：${get.translation(`${s}_info`)}`);
						}
						const mRes =
							(await target
								.chooseControl(limited3)
								.set("dialog", dialog2)
								.set("ai", () => {
									const pref = [
										"diy_wwqm_zhenji_fencheng",
										"diy_wwqm_luanwu",
										"diy_wwqm_yeyan",
										"diy_wwqm_zhizhe",
										"diy_wwqm_qimou",
										"diy_wwqm_mengshi",
									];
									for (const s of pref) {
										if (limited3.includes(s)) {
											return s;
										}
									}
									return limited3[0];
								})
								.forResult()) ?? {};
						const chosenLimited = mRes.control && limited3.includes(mRes.control) ? mRes.control : limited3[0];
						await target.addSkillLog(chosenLimited);
					}
				} else {
					await player.draw(2);
					const muCards = get.cards(2);
					if (muCards.length && player.isIn()) {
						const exp = player.addToExpansion(muCards, "draw");
						exp.gaintag.add("diy_wwqm_weimu");
						await exp;
						await checkWeimuFourSuits(player);
					}
				}
			},
			ai: {
				threaten: 1.6,
			},
		},

		// ================= 鸩计 6 个负面锁定技 =================
		diy_wwqm_chouhai: {
			audio: "chouhai",
			forced: true,
			trigger: {
				player: "damageBegin4",
			},
			filter(event, player) {
				return player.countCards("h") === 0;
			},
			async content(event, trigger) {
				trigger.num++;
			},
			ai: {
				effect: {
					target(card, player, target) {
						if (get.tag(card, "damage") && target.countCards("h") === 0) {
							return [1, -1];
						}
					},
				},
			},
		},
		diy_wwqm_benghuai: {
			audio: "benghuai",
			forced: true,
			trigger: {
				player: "phaseJieshuBegin",
			},
			filter(event, player) {
				return player.isMaxHp();
			},
			async content(event, trigger, player) {
				const res =
					(await player
						.chooseControl(["失去1点体力", "减1点体力上限"])
						.set("prompt", "崩坏：选择失去1点体力或减1点体力上限")
						.set("ai", () => (player.hp <= 2 && player.maxHp > 2 ? "减1点体力上限" : "失去1点体力"))
						.forResult()) ?? {};
				if (res.control === "减1点体力上限") {
					await player.loseMaxHp(1);
				} else {
					await player.loseHp(1);
				}
			},
		},
		diy_wwqm_bihun: {
			audio: "bihun",
			forced: true,
			trigger: {
				player: "useCard",
			},
			filter(event, player) {
				return player.countCards("h") > player.maxHp && (event.targets ?? []).some((t: Player) => t !== player);
			},
			async content(event, trigger, player) {
				const origTargets: Player[] = (trigger.targets ?? []).slice();
				trigger.targets.length = 0;
				trigger.all_excluded = true;
				const cards: Card[] = Array.isArray(trigger.cards) ? trigger.cards.filter((c: Card) => c && !c.isViewAsCard) : [];
				if (origTargets.length === 1 && origTargets[0] !== player && origTargets[0].isIn() && cards.length) {
					trigger.cards.length = 0;
					await origTargets[0].gain(cards, "gain2");
				}
			},
		},
		_diy_wwqm_dushi_global: {
			charlotte: true,
			mod: {
				cardEnabled(card, player) {
					const dying: Player | undefined = _status.event?.dying;
					if (dying && dying !== player && dying.hasSkill("diy_wwqm_dushi") && card.name === "tao") {
						return false;
					}
				},
				cardSavable(card, player) {
					const dying: Player | undefined = _status.event?.dying;
					if (dying && dying !== player && dying.hasSkill("diy_wwqm_dushi") && card.name === "tao") {
						return false;
					}
				},
			},
		},
		diy_wwqm_dushi: {
			audio: "wansha",
			forced: true,
			forceDie: true,
			trigger: {
				player: "die",
			},
			filter(event, player) {
				return game.hasPlayer(p => p !== player && p.isAlive());
			},
			async content(event, trigger, player) {
				const res =
					(await player
						.chooseTarget({
							prompt: "毒逝：选择一名其他角色获得【毒逝】",
							filterTarget: lib.filter.notMe,
							forced: true,
							ai(target) {
								return -get.attitude(player, target);
							},
						})
						.forResult()) ?? {};
				const target: Player | undefined = res.bool && res.targets?.length ? res.targets[0] : undefined;
				if (target?.isIn()) {
					await target.addSkillLog("diy_wwqm_dushi");
				}
			},
		},
		diy_wwqm_chanyuan: {
			audio: "chanyuan",
			forced: true,
			marktext: "怨",
			intro: {
				content: "你的体力值为1时，你的其他技能失效。",
			},
			init(player) {
				if (player.hp === 1) {
					player.markSkill("diy_wwqm_chanyuan");
				}
			},
			skillBlocker(skill, player) {
				return player.hp === 1 && skill !== "diy_wwqm_chanyuan";
			},
			trigger: {
				player: ["changeHp", "recoverAfter", "damageEnd", "loseHpAfter"],
			},
			silent: true,
			async content(event, trigger, player) {
				if (player.hp === 1) {
					player.markSkill("diy_wwqm_chanyuan");
				} else {
					player.unmarkSkill("diy_wwqm_chanyuan");
				}
			},
		},
		diy_wwqm_baonu: {
			marktext: "怒",
			intro: {
				name: "暴怒",
				content: "mark",
			},
		},
		diy_wwqm_wumou: {
			audio: "wumou",
			forced: true,
			group: ["diy_wwqm_wumou_mark", "diy_wwqm_wumou_cost"],
			subSkill: {
				mark: {
					trigger: {
						source: "damageSource",
						player: "damageEnd",
					},
					forced: true,
					async content(event, trigger, player) {
						player.addMark("diy_wwqm_baonu", 1);
					},
				},
				cost: {
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter(event) {
						return get.type(event.card) === "trick";
					},
					async content(event, trigger, player) {
						if (player.countMark("diy_wwqm_baonu") > 0) {
							const res =
								(await player
									.chooseControl(["弃置1枚暴怒", "失去1点体力"])
									.set("prompt", "无谋：选择弃置1枚“暴怒”标记或失去1点体力")
									.set("ai", () => "弃置1枚暴怒")
									.forResult()) ?? {};
							if (res.control === "失去1点体力") {
								await player.loseHp(1);
							} else {
								player.removeMark("diy_wwqm_baonu", 1);
							}
						} else {
							await player.loseHp(1);
						}
					},
				},
			},
		},

		// ================= 鸩计 6 个限定技 =================
		diy_wwqm_luanwu: {
			audio: "luanwu",
			limited: true,
			skillAnimation: true,
			animationColor: "gray",
			enable: "phaseUse",
			async content(event, trigger, player) {
				player.awakenSkill("diy_wwqm_luanwu");
				const targets = game.filterPlayer(p => p !== player).sortBySeat(player);
				for (const t of targets) {
					if (!t.isIn()) {
						continue;
					}
					const others = game.filterPlayer(p => p !== t);
					if (!others.length) {
						continue;
					}
					const minDist = Math.min(...others.map(p => get.distance(t, p)));
					const nearest = others.filter(p => get.distance(t, p) === minDist);
					const res =
						(await t
							.chooseToUse({
								prompt: "乱武：对距离最近的一名角色使用一张【杀】，否则失去1点体力",
								filterCard(card) {
									return card.name === "sha";
								},
								filterTarget(card, p, target) {
									return nearest.includes(target);
								},
							})
							.forResult()) ?? {};
					if (!res.bool && t.isIn()) {
						await t.loseHp(1);
					}
				}
			},
			ai: {
				order: 1.5,
				result: {
					player(player) {
						const enemies = game.filterPlayer(p => p !== player && get.attitude(player, p) < 0);
						const allies = game.filterPlayer(p => p !== player && get.attitude(player, p) > 0);
						if (allies.some(a => a.hp <= 1)) {
							return 0;
						}
						return enemies.length >= 2 || enemies.some(e => e.hp <= 1) ? 2 : 0;
					},
				},
			},
		},
		diy_wwqm_qimou: {
			audio: "qimou",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			enable: "phaseUse",
			filter(event, player) {
				return player.hp > 0;
			},
			async content(event, trigger, player) {
				player.awakenSkill("diy_wwqm_qimou");
				const opts = Array.from({ length: player.hp }, (_, i) => String(i + 1));
				const res =
					(await player
						.chooseControl(opts)
						.set("prompt", "奇谋：选择失去的体力值 X（本回合距离-X且可多出X张杀）")
						.set("ai", () => {
							const shaCount = player.countCards("h", "sha");
							const safe = Math.max(1, Math.min(player.hp - 1, Math.max(1, shaCount - 1)));
							return String(safe);
						})
						.forResult()) ?? {};
				const x = Math.max(1, Math.min(player.hp, Number(res.control || "1")));
				await player.loseHp(x);
				if (player.isIn()) {
					player.storage.diy_wwqm_qimou_x = x;
					player.addTempSkill("diy_wwqm_qimou_buff");
				}
			},
			ai: {
				order: 6,
				result: {
					player(player) {
						return player.hp >= 3 && player.countCards("h", "sha") >= 2 ? 1.5 : 0;
					},
				},
			},
		},
		diy_wwqm_qimou_buff: {
			charlotte: true,
			mod: {
				globalFrom(from, to, distance) {
					return distance - (from.storage.diy_wwqm_qimou_x || 0);
				},
				cardUsable(card, player, num) {
					if (card.name === "sha") {
						return num + (player.storage.diy_wwqm_qimou_x || 0);
					}
				},
			},
			onremove(player) {
				delete player.storage.diy_wwqm_qimou_x;
			},
		},
		diy_wwqm_zhenji_fencheng: {
			audio: "fencheng",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			enable: "phaseUse",
			async content(event, trigger, player) {
				player.awakenSkill("diy_wwqm_zhenji_fencheng");
				const targets = game.filterPlayer(p => p !== player).sortBySeat(player);
				let minDiscard = 1;
				for (const t of targets) {
					if (!t.isIn()) {
						continue;
					}
					if (t.countDiscardableCards(t, "he") >= minDiscard) {
						const res =
							(await t
								.chooseToDiscard({
									prompt: `焚城：弃置至少${minDiscard}张牌，否则受到${get.translation(player)}造成的2点火焰伤害`,
									position: "he",
									selectCard: [minDiscard, Infinity],
									ai(card) {
										if (ui.selected.cards.length >= minDiscard) {
											return 0;
										}
										if (t.hp <= 2) {
											return 9 - get.value(card, t);
										}
										return minDiscard <= 2 ? 6.5 - get.value(card, t) : 0;
									},
								})
								.forResult()) ?? {};
						if (res.bool && res.cards?.length) {
							minDiscard = res.cards.length + 1;
							continue;
						}
					}
					minDiscard = 1;
					await t.damage(2, "fire", player);
				}
			},
			ai: {
				order: 2,
				result: {
					player(player) {
						const enemies = game.filterPlayer(p => p !== player && get.attitude(player, p) < 0);
						const allies = game.filterPlayer(p => p !== player && get.attitude(player, p) > 0);
						if (allies.some(a => a.hp <= 2 && a.countCards("he") <= 1)) {
							return 0;
						}
						return enemies.length >= 2 || enemies.some(e => e.hp <= 2) ? 2 : 0;
					},
				},
			},
		},
		diy_wwqm_yeyan: {
			audio: "yeyan",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			enable: "phaseUse",
			async content(event, trigger, player) {
				player.awakenSkill("diy_wwqm_yeyan");
				const hs = player.getCards("h");
				const canBig = ["spade", "heart", "club", "diamond"].every(s => hs.some(c => get.suit(c) === s));
				let mode = "小业炎（选1~3名角色各1点火焰伤害）";
				if (canBig) {
					const optSmall = "小业炎（选1~3名角色各1点火焰伤害）";
					const optBig = "大业炎（弃4花色手牌并失3血，造成3点或2+1点火焰伤害）";
					const mRes =
						(await player
							.chooseControl([optSmall, optBig])
							.set("prompt", "业炎：选择发动模式")
							.set("ai", () => {
								// 仅当敌方最后存活核心 <= 3 血且自己血量充足时才用大业炎，避免自杀
								const canKill = game.hasPlayer(p => get.attitude(player, p) < 0 && p.hp <= 3 && p.hp >= 2);
								return player.hp >= 4 && canKill ? optBig : optSmall;
							})
							.forResult()) ?? {};
					if (mRes.control) {
						mode = mRes.control;
					}
				}
				if (mode.startsWith("大业炎") && canBig) {
					const cRes =
						(await player
							.chooseCard({
								prompt: "大业炎：弃置四张花色各不相同的手牌",
								position: "h",
								selectCard: 4,
								forced: true,
								filterCard(card) {
									const s = get.suit(card);
									return Boolean(s) && !ui.selected.cards.some((c: Card) => get.suit(c) === s);
								},
								ai(card) {
									return 8 - get.value(card, player);
								},
							})
							.forResult()) ?? {};
					if (cRes.bool && cRes.cards?.length === 4) {
						await player.discard(cRes.cards);
						await player.loseHp(3);
						if (!player.isIn()) {
							return;
						}
						const tRes =
							(await player
								.chooseTarget({
									prompt: "大业炎：选1名角色造成3点火焰伤害，或选2名角色分别造成2点与1点火焰伤害",
									selectTarget: [1, 2],
									forced: true,
									ai(target) {
										return get.damageEffect(target, player, player, "fire");
									},
								})
								.forResult()) ?? {};
						if (tRes.bool && tRes.targets?.length) {
							if (tRes.targets.length === 1) {
								await tRes.targets[0].damage(3, "fire", player);
							} else {
								await tRes.targets[0].damage(2, "fire", player);
								if (tRes.targets[1].isIn()) {
									await tRes.targets[1].damage(1, "fire", player);
								}
							}
						}
					}
				} else {
					const tRes =
						(await player
							.chooseTarget({
								prompt: "小业炎：选择1至3名角色，各造成1点火焰伤害",
								selectTarget: [1, 3],
								forced: true,
								ai(target) {
									return get.damageEffect(target, player, player, "fire");
								},
							})
							.forResult()) ?? {};
					if (tRes.bool && tRes.targets?.length) {
						for (const t of tRes.targets.slice().sortBySeat(player)) {
							if (t.isIn()) {
								await t.damage(1, "fire", player);
							}
						}
					}
				}
			},
			ai: {
				order: 5,
				result: {
					player(player) {
						const enemies = game.filterPlayer(p => get.attitude(player, p) < 0);
						return enemies.length >= 1 ? 2 : 0;
					},
				},
			},
		},
		diy_wwqm_mengshi: {
			audio: "mengshi",
			limited: true,
			skillAnimation: true,
			animationColor: "wood",
			trigger: {
				player: "phaseJieshuBegin",
			},
			filter(event, player) {
				return game.countPlayer(p => p !== player) >= 2;
			},
			async cost(event, trigger, player) {
				const res =
					(await player
						.chooseTarget({
							prompt: "盟势：选择两名其他角色，失去其体力差点的体力并交换其体力值",
							filterTarget: lib.filter.notMe,
							selectTarget: 2,
							ai(target) {
								if (ui.selected.targets.length === 0) {
									// 优先找残血队友或满血敌人
									if (get.attitude(player, target) > 0 && target.hp <= 2) {
										return 8;
									}
									if (get.attitude(player, target) < 0 && target.hp >= 3) {
										return 6;
									}
									return 0;
								}
								const first = ui.selected.targets[0];
								const diff = Math.abs(first.hp - target.hp);
								if (diff >= player.hp || diff === 0) {
									return 0;
								}
								// 一友一敌且队友血少敌方血多时大赚
								if (get.attitude(player, first) > 0 && get.attitude(player, target) < 0 && target.hp > first.hp) {
									return 10;
								}
								if (get.attitude(player, first) < 0 && get.attitude(player, target) > 0 && first.hp > target.hp) {
									return 10;
								}
								return 0;
							},
						})
						.forResult()) ?? {};
				event.result = {
					bool: Boolean(res.bool && res.targets?.length === 2),
					targets: res.targets ?? [],
				};
			},
			async content(event, trigger, player) {
				const [t1, t2] = event.targets as Player[];
				if (!t1?.isIn() || !t2?.isIn()) {
					return;
				}
				player.awakenSkill("diy_wwqm_mengshi");
				const diff = Math.abs(t1.hp - t2.hp);
				if (diff > 0) {
					await player.loseHp(diff);
				}
				if (player.isIn() && t1.isIn() && t2.isIn()) {
					const hp1 = t1.hp;
					const hp2 = t2.hp;
					t1.hp = Math.min(hp2, t1.maxHp);
					t2.hp = Math.min(hp1, t2.maxHp);
					t1.update();
					t2.update();
					player.storage.diy_wwqm_mengshi_targets = [t1, t2];
					player.addSkill("diy_wwqm_mengshi_buff");
				}
			},
		},
		diy_wwqm_mengshi_buff: {
			charlotte: true,
			trigger: {
				global: "phaseEnd",
			},
			forced: true,
			filter(event, player) {
				const pair: Player[] | undefined = player.storage.diy_wwqm_mengshi_targets;
				if (!pair || pair.length !== 2) {
					return false;
				}
				if (!pair[0].isIn() || !pair[1].isIn()) {
					delete player.storage.diy_wwqm_mengshi_targets;
					player.removeSkill("diy_wwqm_mengshi_buff");
					return false;
				}
				return true;
			},
			async content(event, trigger, player) {
				await player.draw(1);
				if (player.isIn() && player.isDamaged()) {
					await player.recover(1);
				}
			},
		},
		diy_wwqm_zhizhe: {
			audio: "zhizhe",
			limited: true,
			skillAnimation: true,
			animationColor: "water",
			enable: "phaseUse",
			position: "h",
			selectCard: 1,
			filterCard: true,
			discard: false,
			lose: false,
			delay: false,
			filter(event, player) {
				return player.countCards("h") > 0;
			},
			check(card) {
				const player = get.player();
				// 优先复制高价值通用牌（桃/无中/顺手/过河/杀）
				return get.value(card, player);
			},
			async content(event, trigger, player) {
				const orig: Card = event.cards[0];
				if (!orig) {
					return;
				}
				player.awakenSkill("diy_wwqm_zhizhe");
				const copy = game.createCard2(orig.name, orig.suit, orig.number, orig.nature);
				copy.storage = copy.storage ?? {};
				copy.storage.diy_zhizhe_owner = player.playerid;
				const g = player.gain(copy, "gain2");
				g.gaintag.add("diy_wwqm_zhizhe");
				await g;
				player.addSkill("diy_wwqm_zhizhe_loop");
			},
			ai: {
				order: 8,
				result: {
					player(player) {
						return player.hasCards("h", c => get.value(c, player) >= 6) ? 1.5 : 0;
					},
				},
			},
		},
		diy_wwqm_zhizhe_loop: {
			charlotte: true,
			mod: {
				cardEnabled(card, player) {
					const curPhase = _status.event?.getParent?.("phase");
					if (
						curPhase &&
						card?.storage?.diy_zhizhe_owner === player.playerid &&
						card?.storage?.diy_zhizhe_ban_phase === curPhase
					) {
						return false;
					}
				},
				cardRespondable(card, player) {
					const curPhase = _status.event?.getParent?.("phase");
					if (
						curPhase &&
						card?.storage?.diy_zhizhe_owner === player.playerid &&
						card?.storage?.diy_zhizhe_ban_phase === curPhase
					) {
						return false;
					}
				},
			},
			trigger: {
				player: ["useCardAfter", "respondAfter"],
			},
			forced: true,
			filter(event, player) {
				const cards: Card[] = Array.isArray(event.cards) ? event.cards : [];
				return cards.some(c => c?.storage?.diy_zhizhe_owner === player.playerid && get.position(c, true) === "d");
			},
			async content(event, trigger, player) {
				const cards: Card[] = (trigger.cards ?? []).filter(
					(c: Card) => c?.storage?.diy_zhizhe_owner === player.playerid && get.position(c, true) === "d"
				);
				if (!cards.length) {
					return;
				}
				const curPhase = trigger.getParent("phase");
				for (const c of cards) {
					c.storage.diy_zhizhe_ban_phase = curPhase;
				}
				const g = player.gain(cards, "gain2");
				g.gaintag.add("diy_wwqm_zhizhe");
				await g;
			},
		},

		// ================= 法正 =================
		diy_wwqm_yuan: {
			charlotte: true,
			marktext: "怨",
			intro: {
				name: "怨",
				content: "当前拥有 # 枚“怨”标记（法正对你使用【杀】时可移去1枚并摸1张牌、此【杀】不计次数）",
			},
		},
		diy_wwqm_dingjun: {
			audio: "enyuan",
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			check() {
				return true;
			},
			prompt2: "定军：你可以先弃置（全区域）或重铸（仅手牌）任意张牌，再将区域总牌数调整至5并获得对应效果",
			async executeDingjun(player: Player, isJieshu: boolean) {
				if (!player.isIn()) {
					return;
				}
				// 1. 可先弃置任意张牌（全区域 hej）
				if (player.countCards("hej") > 0) {
					const discRes =
						(await player
							.chooseCard({
								prompt: "定军：可先弃置任意张牌（手牌/装备/判定区），直接点取消则跳过",
								position: "hej",
								selectCard: [1, Infinity],
								filterCard(card) {
									return lib.filter.cardDiscardable(card, player);
								},
								ai(card) {
									// 优先弃掉判定区负面延时锦囊
									if (get.position(card) === "j") {
										return 10;
									}
									// 若当前总牌数恰好为 5 且手里有好输出牌，不轻易破坏强命状态
									const curTotal = player.countCards("hej");
									if (curTotal === 5 && player.hasCard(c => c.name === "sha" || c.name === "juedou", "h")) {
										return 0;
									}
									if (get.position(card) === "e") {
										return 0;
									}
									return 4.5 - get.value(card, player);
								},
							})
							.forResult()) ?? {};
					if (discRes.bool && discRes.cards?.length && player.isIn()) {
						await player.discard(discRes.cards);
					}
				}
				// 2. 可重铸任意张手牌（仅手牌区 h，装备与判定区不可重铸）
				if (player.isIn() && player.countCards("h") > 0) {
					const recRes =
						(await player
							.chooseCard({
								prompt: "定军：可重铸任意张手牌（装备与判定区不可重铸），直接点取消则跳过",
								position: "h",
								selectCard: [1, Infinity],
								ai(card) {
									if (card.name === "tao" || card.name === "wuxie" || card.name === "wuzhong") {
										return 0;
									}
									return 5.5 - get.value(card, player);
								},
							})
							.forResult()) ?? {};
					if (recRes.bool && recRes.cards?.length && player.isIn()) {
						await player.recast(recRes.cards);
					}
				}
				if (!player.isIn()) {
					return;
				}
				// 3. 将全部区域（hej）总牌数调整至 5
				const total = player.countCards("hej");
				if (total < 5) {
					await player.draw(5 - total);
					if (player.isIn()) {
						player.addTempSkill("diy_wwqm_dingjun_max");
					}
				} else if (total === 5) {
					player.addTempSkill("diy_wwqm_dingjun_hit");
					game.log(player, "【定军】区域牌数恰好为5，本回合使用牌不可被响应");
				} else {
					await player.chooseToDiscard("hej", total - 5, true);
					if (!isJieshu && player.isIn()) {
						player.addTempSkill("diy_wwqm_dingjun_jieshu");
					}
				}
			},
			async content(event, trigger, player) {
				await (lib.skill.diy_wwqm_dingjun as any).executeDingjun(player, false);
			},
			subSkill: {
				max: {
					charlotte: true,
					mod: {
						maxHandcard(player, num) {
							return num + 2;
						},
					},
				},
				hit: {
					charlotte: true,
					trigger: {
						player: "useCard",
					},
					forced: true,
					popup: false,
					async content(event, trigger) {
						trigger.directHit.addArray(game.players);
					},
				},
				jieshu: {
					audio: "enyuan",
					charlotte: true,
					trigger: {
						player: "phaseJieshuBegin",
					},
					check() {
						return true;
					},
					prompt2: "定军：结束阶段可再次发动一次【定军】",
					async content(event, trigger, player) {
						await (lib.skill.diy_wwqm_dingjun as any).executeDingjun(player, true);
					},
				},
			},
			ai: {
				threaten: 2.1,
			},
		},
		diy_wwqm_baoen: {
			audio: "enyuan",
			enable: "phaseUse",
			position: "h",
			selectCard: [1, Infinity],
			filter(event, player) {
				return player.hasCard(
					c =>
						!c.hasGaintag("diy_wwqm_en_card") &&
						(get.type(c) === "basic" || get.type(c, "trick") === "trick") &&
						(["tao", "jiu", "wuzhong", "tiesuo", "taoyuan", "wugu", "huogong"].includes(c.name) ||
							lib.filter.targetEnabled2(c, player, player)),
					"h"
				);
			},
			filterCard(card, player) {
				if (card.hasGaintag("diy_wwqm_en_card")) {
					return false;
				}
				if (get.type(card) !== "basic" && get.type(card, "trick") !== "trick") {
					return false;
				}
				return (
					["tao", "jiu", "wuzhong", "tiesuo", "taoyuan", "wugu", "huogong"].includes(card.name) ||
					lib.filter.targetEnabled2(card, player, player)
				);
			},
			check(card) {
				// 优先给桃、无中生有、酒挂“恩”带队友起飞
				if (card.name === "wuzhong") {
					return 10;
				}
				if (card.name === "tao") {
					return 9;
				}
				if (card.name === "jiu") {
					return 7;
				}
				return 5;
			},
			discard: false,
			lose: false,
			delay: false,
			async content(event, trigger, player) {
				const cards: Card[] = event.cards ?? [];
				if (!cards.length) {
					return;
				}
				player.addGaintag(cards, "diy_wwqm_en_card");
				for (const c of cards) {
					c.storage = c.storage || {};
					c.storage._diyEnOwner = player;
				}
				game.log(player, "将", cards, "标记为了“恩”");
			},
			group: ["diy_wwqm_baoen_extra", "diy_wwqm_baoen_cleanup"],
			subSkill: {
				extra: {
					audio: "enyuan",
					trigger: {
						player: "useCard2",
					},
					filter(event, player) {
						const cards: Card[] = Array.isArray(event.cards) ? event.cards : [];
						const hasEn = cards.some(c => c && (c.hasGaintag?.("diy_wwqm_en_card") || c.storage?._diyEnOwner === player));
						if (!hasEn) {
							return false;
						}
						return game.hasPlayer(t => t !== player && t.isIn() && !event.targets.includes(t));
					},
					async cost(event, trigger, player) {
						const card = trigger.card;
						const isGood = ["tao", "jiu", "wuzhong", "taoyuan", "wugu"].includes(card.name);
						const res =
							(await player
								.chooseTarget({
									prompt: `报恩：可为带“恩”的【${get.translation(card.name)}】额外指定一名其他角色为目标`,
									filterTarget(c, p, target) {
										return target !== p && target.isIn() && !trigger.targets.includes(target);
									},
									ai(target) {
										const att = get.attitude(player, target);
										if (isGood) {
											if (att <= 0) {
												return 0;
											}
											if (card.name === "tao" && !target.isDamaged()) {
												return 0;
											}
											return att * (card.name === "tao" && target.hp <= 2 ? 3 : 2);
										}
										return get.effect(target, card, player, player);
									},
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool && res.targets?.length),
							targets: res.targets?.slice() ?? [],
						};
					},
					async content(event, trigger, player) {
						const target: Player | undefined = event.targets?.[0];
						if (target && target.isIn()) {
							trigger.targets.add(target);
							player.line(target, "green");
							game.log(player, "发动【报恩】，为", trigger.card, "额外指定了", target);
						}
					},
				},
				cleanup: {
					trigger: {
						player: ["loseAfter", "useCardAfter"],
					},
					forced: true,
					silent: true,
					async content(event, trigger, player) {
						const hs = player.getCards("h");
						const cards: Card[] = Array.isArray(trigger.cards) ? trigger.cards : [];
						for (const c of cards) {
							if (c?.storage?._diyEnOwner === player && !hs.includes(c)) {
								// useCard 过程中保留到 useCardAfter 再清理，防止 useCard2 漏判
								if (event.triggername === "useCardAfter" || trigger.getParent?.()?.name !== "useCard") {
									delete c.storage._diyEnOwner;
								}
							}
						}
					},
				},
			},
			ai: {
				order: 9.2,
				result: {
					player(player) {
						return player.hasCard(
							c => !c.hasGaintag("diy_wwqm_en_card") && ["wuzhong", "tao", "jiu"].includes(c.name),
							"h"
						)
							? 2
							: 0;
					},
				},
				threaten: 1.9,
			},
		},
		diy_wwqm_jiyuan: {
			audio: "xuanhuo",
			group: ["diy_wwqm_jiyuan_hurt", "diy_wwqm_jiyuan_sha"],
			subSkill: {
				hurt: {
					audio: "enyuan",
					trigger: {
						player: "damageEnd",
					},
					getIndex(event) {
						return Math.max(1, event.num || 1);
					},
					forced: true,
					filter(event, player) {
						return Boolean(event.source && event.source !== player && event.source.isIn());
					},
					async content(event, trigger, player) {
						const src: Player = trigger.source;
						if (!src.isIn() || !player.isIn()) {
							return;
						}
						src.addMark("diy_wwqm_yuan", 1);
						if (src.countCards("he") === 0) {
							await src.loseHp(1);
							return;
						}
						const giveRes =
							(await src
								.chooseCard({
									prompt: `记怨：交给${get.translation(player)}一张牌（非红桃则其摸1张牌），否则你失去1点体力`,
									position: "he",
									selectCard: 1,
									ai(card) {
										if (src.hp <= 1) {
											return get.suit(card) === "heart" ? 12 - get.value(card, src) : 9 - get.value(card, src);
										}
										if (get.suit(card) === "heart") {
											return 8 - get.value(card, src);
										}
										return 6 - get.value(card, src);
									},
								})
								.forResult()) ?? {};
						if (giveRes.bool && giveRes.cards?.length && src.isIn() && player.isIn()) {
							const given = giveRes.cards[0];
							const isHeart = get.suit(given) === "heart";
							await src.give(giveRes.cards, player, false);
							if (!isHeart && player.isIn()) {
								await player.draw(1);
							}
						} else if (src.isIn()) {
							await src.loseHp(1);
						}
					},
				},
				sha: {
					audio: "xuanhuo",
					trigger: {
						player: "useCard",
					},
					filter(event, player) {
						return (
							event.card?.name === "sha" &&
							Array.isArray(event.targets) &&
							event.targets.some((t: Player) => t.hasMark("diy_wwqm_yuan"))
						);
					},
					async cost(event, trigger, player) {
						const yuanTargets = (trigger.targets as Player[]).filter(t => t.hasMark("diy_wwqm_yuan"));
						if (yuanTargets.length === 1) {
							const { bool } =
								(await player
									.chooseBool(`记怨：是否移去${get.translation(yuanTargets[0])}的1枚“怨”，摸一张牌且此【杀】不计入次数限制？`)
									.set("ai", () => true)
									.forResult()) ?? {};
							event.result = { bool: Boolean(bool), targets: bool ? [yuanTargets[0]] : [] };
							return;
						}
						const res =
							(await player
								.chooseTarget({
									prompt: "记怨：可选择一名拥有“怨”的目标，移去其1枚“怨”、摸一张牌且此【杀】不计次数",
									filterTarget(c, p, target) {
										return yuanTargets.includes(target);
									},
									ai(target) {
										return -get.attitude(player, target) + 5;
									},
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool && res.targets?.length),
							targets: res.targets?.slice() ?? [],
						};
					},
					async content(event, trigger, player) {
						const target: Player | undefined = event.targets?.[0];
						if (!target || !target.hasMark("diy_wwqm_yuan")) {
							return;
						}
						target.removeMark("diy_wwqm_yuan", 1);
						if (trigger.addCount !== false) {
							trigger.addCount = false;
							const stat = player.getStat();
							if (stat?.card?.sha && stat.card.sha > 0) {
								stat.card.sha--;
							}
						}
						if (player.isIn()) {
							await player.draw(1);
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
	},
	translate: {
		diy_wwqm_liru: "李儒",
		diy_wwqm_jiaxu: "贾诩",
		diy_wwqm_fazheng: "法正",
		diy_wwqm_yuan: "怨",
		diy_wwqm_dingjun: "定军",
		diy_wwqm_dingjun_max: "定军",
		diy_wwqm_dingjun_hit: "定军",
		diy_wwqm_dingjun_jieshu: "定军",
		diy_wwqm_dingjun_info:
			"准备阶段，你可以先弃置（全区域）或重铸（仅手牌）任意张牌，然后将你全部区域总牌数调整至5：若因此摸牌，本回合手牌上限+2；若牌数不变，本回合你使用的牌不可被响应；若因此弃牌，本回合结束阶段可再发动一次【定军】。",
		diy_wwqm_baoen: "报恩",
		diy_wwqm_baoen_extra: "报恩",
		diy_wwqm_baoen_cleanup: "报恩",
		diy_wwqm_baoen_info:
			"出牌阶段，你可以将任意张可指定自己为目标的基本牌或锦囊牌手牌标记为“恩”（持续至离开手牌）；当你使用带“恩”标记的牌时，可以额外指定一名其他角色为目标。",
		diy_wwqm_jiyuan: "记怨",
		diy_wwqm_jiyuan_hurt: "记怨",
		diy_wwqm_jiyuan_sha: "记怨",
		diy_wwqm_jiyuan_info:
			"当你每受到1点伤害后，伤害来源获得1枚“怨”并须选择一项：1.交给你一张牌（若不为♥则你摸一张牌）；2.失去1点体力。当你对有“怨”的角色使用【杀】时，你可以移去其1枚“怨”，摸一张牌且此【杀】不计入出牌阶段使用次数限制。",
		diy_wwqm_weimu: "帷幕",
		diy_wwqm_weimu_collect: "帷幕",
		diy_wwqm_weimu_cancel: "帷幕",
		diy_wwqm_weimu_ignore: "帷幕不计上限",
		diy_wwqm_weimu_info:
			"锁定技，你将每回合进入弃牌堆的第1张牌置于你武将牌前，称为“幕”，其他角色不能使用与“幕”同花色的牌指定你为目标。你受到其他角色技能效果时，你可交给其一张“幕”并取消之。“幕”花色达到4种时，你自选获得每种花色各一张且不计入手牌上限。",
		diy_wwqm_jianshu: "间书",
		diy_wwqm_jianshu_info:
			"出牌阶段限一次，你可以将一张黑色手牌交给一名其他角色，然后选择另一名其他角色，令这两名角色拼点：赢的角色随机弃置一张牌，没赢的角色失去1点体力。若有角色因此死亡，此技能视为未发动过。",
		diy_wwqm_zhenji: "鸩计",
		diy_wwqm_zhenji_info:
			"限定技，每回合开始时，若你已受伤，你可以令当前回合角色选择是否接受：若其接受，其先从随机三个负面锁定技中选择一个获得，再从随机三个限定技中选择一个获得；若其拒绝，你摸两张牌并将牌堆顶两张牌置于武将牌前称为“幕”。",
		diy_wwqm_chouhai: "仇海",
		diy_wwqm_chouhai_info: "锁定技，当你受到伤害时，若你没有手牌，此伤害+1。",
		diy_wwqm_benghuai: "崩坏",
		diy_wwqm_benghuai_info: "锁定技，结束阶段，若你的体力是全场最多的（或之一），你须选择一项：失去1点体力，或减1点体力上限。",
		diy_wwqm_bihun: "弼昏",
		diy_wwqm_bihun_info:
			"锁定技，当你使用牌指定其他角色为目标时，若你的手牌数大于体力上限，你取消之；若目标唯一，令其获得此牌，否则将此牌置入弃牌堆。",
		diy_wwqm_dushi: "毒逝",
		diy_wwqm_dushi_info: "锁定技，你处于濒死状态时，其他角色不能对你使用【桃】。你死亡时，你选择一名其他角色获得“毒逝”。",
		diy_wwqm_chanyuan: "缠怨",
		diy_wwqm_chanyuan_info: "锁定技，你的体力值为1时，你的其他技能失效。",
		diy_wwqm_baonu: "暴怒",
		diy_wwqm_wumou: "无谋",
		diy_wwqm_wumou_mark: "无谋",
		diy_wwqm_wumou_cost: "无谋",
		diy_wwqm_wumou_info:
			"锁定技，当你造成伤害或受到伤害时，你获得1枚“暴怒”标记；当你使用普通锦囊牌时，你须弃置1枚“暴怒”标记或失去1点体力。",
		diy_wwqm_luanwu: "乱武",
		diy_wwqm_luanwu_info:
			"限定技，出牌阶段，你可以令所有其他角色依次选择：对各自距离最小的另一名角色使用一张【杀】，否则失去1点体力。",
		diy_wwqm_qimou: "奇谋",
		diy_wwqm_qimou_info:
			"限定技，出牌阶段，你可以失去任意点体力，然后直到回合结束，你计算与其他角色的距离-X，且你可以多使用X张【杀】。",
		diy_wwqm_zhenji_fencheng: "焚城",
		diy_wwqm_zhenji_fencheng_info:
			"限定技，出牌阶段，你可以令所有其他角色依次选择一项：1.弃置至少X张牌（X为发动此技能时该角色的上家以此法弃置牌的数量+1，初始X=1）；2.受到你造成的2点火焰伤害。",
		diy_wwqm_yeyan: "业炎",
		diy_wwqm_yeyan_info:
			"限定技，出牌阶段，你可以选择1至3名角色，分别对他们造成最多共3点火焰伤害（可任意分配）。若你将对1名角色分配2点或更多的火焰伤害，你必须先弃置4张花色各不相同的手牌并失去3点体力。",
		diy_wwqm_mengshi: "盟势",
		diy_wwqm_mengshi_info:
			"限定技，结束阶段，你可以失去X点体力（X为两名其他角色的体力值差），然后交换这两名角色的体力值。若如此做，直到“盟势”一方死亡，每个回合结束时，你摸一张牌并回复1点体力。",
		diy_wwqm_zhizhe: "智哲",
		diy_wwqm_zhizhe_info:
			"限定技，出牌阶段，你可以复制一张手牌。此牌因你使用或打出进入弃牌堆时，改为将此牌收回手牌，且本回合不能再使用或打出。",
		diy_wwqm_linked: "连",
		diy_wwqm_juece: "绝策",
		diy_wwqm_juece_info: "你的回合内，当一名角色失去最后的手牌后，你摸一张牌；结束阶段，你可以对一名没有手牌的角色造成1点伤害。",
		diy_wwqm_mieji: "灭计",
		diy_wwqm_mieji_info:
			"转换技，你的回合内使用牌时，你可以：阳，摸两张牌并连接场上至多两张牌；阴，横置至多X名角色并弃置X张牌（不足全弃）。（X为本回合你经历当前状态的次数；连接牌：贴上“连”标记，其中一张进入弃牌堆后，场上所有其余被连接的牌均置入弃牌堆）",
		diy_wwqm_fencheng: "焚城",
		diy_wwqm_fencheng_info:
			"限定技，出牌阶段，你可以选择一名其他角色，令从该角色起的所有其他角色依次选择一项：1.将自己区域内（手牌或装备区）至多X张牌连接，然后弃置一张牌（X为你当前阴阳状态本回合的经历次数）；2.受到你造成的2点火焰伤害。",
	},
};
