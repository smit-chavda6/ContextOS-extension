const STORAGE_KEY = 'contextos_capsules';

async function getAllCapsules() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      resolve(result[STORAGE_KEY] || []);
    });
  });
}

// Writes go through the background worker, which serializes them so
// concurrent saves/deletes/renames can't overwrite each other.
function sendCapsuleMessage(message, fallbackError) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response && response.success) {
        resolve(response);
      } else {
        reject(new Error((response && response.error) || fallbackError));
      }
    });
  });
}

async function saveCapsule(capsule) {
  const response = await sendCapsuleMessage({ action: 'saveCapsule', capsule }, 'Failed to save capsule');
  return response.capsule;
}

async function deleteCapsule(id) {
  await sendCapsuleMessage({ action: 'deleteCapsule', id }, 'Failed to delete capsule');
}

async function updateCapsule(id, changes) {
  const response = await sendCapsuleMessage({ action: 'updateCapsule', id, changes }, 'Failed to update capsule');
  return response.capsule;
}
