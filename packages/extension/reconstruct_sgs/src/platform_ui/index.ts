import { lib, game } from "noname";
import type { PackBundle } from "../types.ts";
import {
	shouldEnablePlatformUI,
	registerDiyPacks,
	enforcePureDiyPool,
	applySettingsToEngine,
	loadSettings,
	getPendingView,
	setPendingView,
	getActiveMatch,
	loadSavedRoom,
	markActiveMatch,
	MODE_META,
	type RoomConfig,
} from "./state.ts";
import { injectPlatformStyles } from "./styles.ts";
import { PlatformOverlayApp, applyModeConfigsBeforeLaunch } from "./lobby_codex_room.ts";
import { installCustomChooseCharacterHooks } from "./choose_character.ts";
import { installInGamePlatformUI } from "./ingame_ui.ts";

let precontentInstalled = false;
let contentInstalled = false;

/**
 * 在 Noname precontent 阶段注册国风主大厅 Splash（替代原版 11 竖条启动页）并锁定纯净 DIY 将池
 */
export function initPlatformUIPrecontent(packs: PackBundle[]): void {
	registerDiyPacks(packs);
	enforcePureDiyPool();

	if (!shouldEnablePlatformUI() || precontentInstalled) {
		return;
	}
	precontentInstalled = true;

	injectPlatformStyles();
	applySettingsToEngine(loadSettings());

	// 判断当前是否正从房间点击“开始游戏”进入对局
	const activeMatch = getActiveMatch();
	const pendingView = getPendingView();

	if (activeMatch && pendingView === "ingame") {
		// 跳过 Splash 直接加载对应模式进入选将与对局
		applyModeConfigsBeforeLaunch(activeMatch);
		try {
			localStorage.setItem(`${lib.configprefix}directstart`, "true");
		} catch {}
		return;
	}

	// 否则强制通过自定义 OnloadSplash 进入国风主大厅（或从局内退出返回的模式房间）
	try {
		localStorage.removeItem(`${lib.configprefix}directstart`);
		lib.config.show_splash = "always";
		lib.config.splash_style = "diy_guofeng_lobby";
	} catch {}

	const guofengSplash = {
		id: "diy_guofeng_lobby",
		name: "国风宣纸大厅",
		async init(node: HTMLDivElement, resolve: (mode: string) => void): Promise<void> {
			node.style.display = "none";
			const app = new PlatformOverlayApp(
				(room: RoomConfig) => {
					applyModeConfigsBeforeLaunch(room);
					const targetMode = MODE_META[room.mode].nonameMode;
					resolve(targetMode);
				},
				() => {
					markActiveMatch(null);
					setPendingView("lobby");
					resolve("connect");
				}
			);
			if (pendingView === "room") {
				app.showRoom(loadSavedRoom());
			} else if (pendingView === "codex") {
				app.showCodex();
			} else {
				app.showLobby();
			}
		},
		async dispose(node: HTMLDivElement): Promise<boolean> {
			node.remove();
			return true;
		},
		preview(): void {},
	};

	if (Array.isArray(lib.onloadSplashes)) {
		if (!lib.onloadSplashes.some((s: any) => s.id === guofengSplash.id)) {
			lib.onloadSplashes.unshift(guofengSplash as any);
		}
	}
}

/**
 * 在 Noname content 阶段（模式已加载、arena 即将启动）挂载定制选将与局内轻量 UI 注入
 */
export function initPlatformUIContent(packs: PackBundle[]): void {
	registerDiyPacks(packs);
	enforcePureDiyPool();

	if (!shouldEnablePlatformUI() || contentInstalled) {
		return;
	}
	contentInstalled = true;

	injectPlatformStyles();
	applySettingsToEngine(loadSettings());

	const activeMatch = getActiveMatch();
	if (!activeMatch) {
		// 若通过原生方式直接进了模式（例如 directstart 缓存或联机），兜底提供一个返回大厅/房间的菜单
		if (lib.config.mode !== "connect") {
			const fallbackRoom = loadSavedRoom();
			installInGamePlatformUI(fallbackRoom);
		}
		return;
	}

	// 接管四模式选将 + 注入局内 4 次刷牌 / 三项菜单 / 互动道具 / Enter 聊天
	installCustomChooseCharacterHooks(activeMatch);
	installInGamePlatformUI(activeMatch);

	// 对局自然结束后，若用户刷新页面默认回到当前模式房间
	if (typeof game?.saveConfig === "function") {
		try {
			localStorage.removeItem(`${lib.configprefix}directstart`);
		} catch {}
	}
}
