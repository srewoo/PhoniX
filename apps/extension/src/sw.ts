import type { ChromeLike } from './openOrFocusApp';
import { onActionClicked, onInstalled, onOmniboxEntered } from './swHandlers';

const api = chrome as unknown as ChromeLike;

chrome.action.onClicked.addListener(() => onActionClicked(api));
chrome.runtime.onInstalled.addListener((details) => onInstalled(api, details));
chrome.omnibox.setDefaultSuggestion({ description: 'Sound out a word in PhoniX, for example: ship' });
chrome.omnibox.onInputEntered.addListener((text) => onOmniboxEntered(api, text));
