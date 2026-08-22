const STORAGE_KEY = 'contextos_capsules';

async function getAllCapsules() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      resolve(result[STORAGE_KEY] || []);
    });
  });
}

async function saveCapsule(capsule) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action: 'saveCapsule', capsule }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response && response.success) {
        resolve(response.capsule);
      } else {
        reject(new Error((response && response.error) || 'Failed to save capsule'));
      }
    });
  });
}

async function deleteCapsule(id) {
  const capsules = await getAllCapsules();
  const filtered = capsules.filter(c => c.id !== id);
  return new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEY]: filtered }, resolve);
  });
}
