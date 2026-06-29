if (typeof chrome === 'undefined' || !chrome.runtime) {
  console.log('Mocking chrome APIs for local page testing...');
  if (typeof window.chrome === 'undefined') {
    window.chrome = {};
  }
  Object.assign(window.chrome, {
    runtime: {
      lastError: null,
      sendMessage: (msg, callback) => {
        console.log('mock runtime.sendMessage', msg);
        if (callback) {
          callback({ 
            success: true, 
            data: { 
              choices: [{ 
                message: { 
                  content: '{"projectName":"Mock Project","goals":["Test goal"],"techStack":["React"],"constraints":[],"decisions":[],"avoidList":[],"openQuestions":[],"codeVault":[],"tone":"normal","deadline":null,"summary":"Mock summary"}' 
                } 
              }] 
            } 
          });
        }
      },
      onMessage: {
        addListener: () => {}
      }
    },
    storage: {
      local: {
        get: (keys, callback) => {
          let mockStorage = {
            contextos_active_provider: localStorage.getItem('mock_contextos_active_provider') || 'openai',
            contextos_provider_keys: {},
            contextos_theme: localStorage.getItem('mock_contextos_theme') || 'dark',
            contextos_capsules: []
          };
          try {
            const storedKeys = localStorage.getItem('mock_contextos_provider_keys');
            if (storedKeys && storedKeys !== 'undefined') {
              mockStorage.contextos_provider_keys = JSON.parse(storedKeys);
            }
          } catch (e) {
            console.error('Failed to parse mock_contextos_provider_keys', e);
          }
          try {
            const storedCaps = localStorage.getItem('mock_contextos_capsules');
            if (storedCaps && storedCaps !== 'undefined') {
              mockStorage.contextos_capsules = JSON.parse(storedCaps);
              mockStorage.contextos_capsules.forEach(c => {
                if (!c.sourceUrl) {
                  c.sourceUrl = 'https://chatgpt.com/c/mock-chat-id';
                }
              });
            }
          } catch (e) {
            console.error('Failed to parse mock_contextos_capsules', e);
          }

          if (typeof keys === 'string') {
            callback({ [keys]: mockStorage[keys] });
          } else if (Array.isArray(keys)) {
            const res = {};
            keys.forEach(k => res[k] = mockStorage[k]);
            callback(res);
          } else {
            callback(mockStorage);
          }
        },
        set: (items, callback) => {
          Object.entries(items).forEach(([k, v]) => {
            if (typeof v === 'object') {
              localStorage.setItem('mock_' + k, JSON.stringify(v));
            } else {
              localStorage.setItem('mock_' + k, v);
            }
          });
          if (callback) callback();
        }
      }
    },
    tabs: {
      query: async () => [{ id: 1, url: 'https://claude.ai/chat/123' }],
      sendMessage: async () => ({ messages: [], chatTitle: 'Mock Claude Chat', url: 'https://claude.ai/chat/123' })
    },
    downloads: {
      download: (opts) => {
        console.log('mock downloads.download', opts);
      }
    }
  });
}
