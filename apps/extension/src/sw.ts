import type { ChromeLike } from './openOrFocusApp';
import { onActionClicked, onInstalled } from './swHandlers';

const api = chrome as unknown as ChromeLike;

chrome.action.onClicked.addListener(() => onActionClicked(api));
chrome.runtime.onInstalled.addListener((details) => onInstalled(api, details));
