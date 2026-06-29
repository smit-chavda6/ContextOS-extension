const STORAGE_KEY = 'contextos_capsules';

async function getAllCapsules() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      resolve(result[STORAGE_KEY] || []);
    });
  });
}

async function saveCapsule(capsule) {
  const capsules = await getAllCapsules();
  
  const textToEmbed = [
    capsule.data?.projectName || capsule.projectName || '',
    (capsule.data?.techStack || []).join(' '),
    capsule.data?.summary || '',
    (capsule.data?.goals || []).join(' ')
  ].join(' ').trim();

  let embedding = null;
  if (textToEmbed) {
    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'generateEmbedding', text: textToEmbed }, resolve);
      });
      if (res && res.success) {
        embedding = res.embedding;
      }
    } catch (e) {
      console.error('Failed to generate embedding:', e);
    }
  }

  const newCapsule = {
    id: Date.now().toString(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    platform: capsule.platform,
    projectName: capsule.projectName || capsule.data?.projectName || 'Unnamed project',
    embedding: embedding,
    sourceUrl: capsule.sourceUrl || '',
    ...capsule.data
  };

  capsules.push(newCapsule);

  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEY]: capsules }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(newCapsule);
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
