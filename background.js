// A tab, not a popup: a popup closes on blur and would kill the recording.
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: 'recorder.html' }));
