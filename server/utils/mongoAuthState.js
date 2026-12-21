const WhatsAppAuth = require('../models/WhatsAppAuth');

/**
 * MongoDB-backed auth state adapter for @whiskeysockets/baileys.
 * Mirrors the shape returned by useMultiFileAuthState(), allowing the
 * WhatsApp session to survive Render container restarts without a disk.
 */
async function useMongoAuthState(baileys) {
  const { initAuthCreds, BufferJSON, proto } = baileys;

  const readData = async (key) => {
    const doc = await WhatsAppAuth.findOne({ key }).lean();
    if (!doc) return null;
    try {
      return JSON.parse(doc.value, BufferJSON.reviver);
    } catch {
      return null;
    }
  };

  const writeData = async (key, data) => {
    const serialized = JSON.stringify(data, BufferJSON.replacer);
    await WhatsAppAuth.findOneAndUpdate(
      { key },
      { key, value: serialized },
      { upsert: true, new: true }
    );
  };

  const removeData = async (key) => {
    await WhatsAppAuth.deleteOne({ key });
  };

  const creds = (await readData('creds')) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === 'app-state-sync-key' && value && proto?.Message?.AppStateSyncKeyData) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            })
          );
          return data;
        },
        set: async (data) => {
          const ops = [];
          for (const category of Object.keys(data)) {
            for (const id of Object.keys(data[category] || {})) {
              const value = data[category][id];
              const key = `${category}-${id}`;
              ops.push(value ? writeData(key, value) : removeData(key));
            }
          }
          await Promise.all(ops);
        },
      },
    },
    saveCreds: () => writeData('creds', creds),
  };
}

async function hasSavedAuthState() {
  const doc = await WhatsAppAuth.findOne({ key: 'creds' }).lean();
  return Boolean(doc);
}

async function clearMongoAuthState() {
  await WhatsAppAuth.deleteMany({});
}

module.exports = {
  useMongoAuthState,
  hasSavedAuthState,
  clearMongoAuthState,
};
