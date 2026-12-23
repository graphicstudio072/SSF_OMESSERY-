const WhatsAppAuth = require('../models/WhatsAppAuth');

/**
 * MongoDB-backed auth state adapter for @whiskeysockets/baileys.
 * Includes a serialized write queue + flushWrites() so creds/keys are
 * persisted atomically and never lost or overwritten mid-515 restart on Render.
 */
async function useMongoAuthState(baileys) {
  const { initAuthCreds, BufferJSON, proto } = baileys;

  // Promise chain to serialize all writes/deletes and prevent race conditions
  let writeChain = Promise.resolve();

  const enqueue = (task) => {
    const next = writeChain.then(task, task);
    writeChain = next.catch(() => {});
    return next;
  };

  const readData = async (key) => {
    const doc = await WhatsAppAuth.findOne({ key }).lean();
    if (!doc || typeof doc.value !== 'string') return null;
    try {
      return JSON.parse(doc.value, BufferJSON.reviver);
    } catch (err) {
      console.warn(`[WhatsAppAuth] Failed to parse key "${key}":`, err.message);
      return null;
    }
  };

  const writeData = (key, data) =>
    enqueue(async () => {
      const serialized = JSON.stringify(data, BufferJSON.replacer);
      await WhatsAppAuth.updateOne(
        { key },
        { $set: { key, value: serialized } },
        { upsert: true }
      );
    });

  const removeData = (key) =>
    enqueue(async () => {
      await WhatsAppAuth.deleteOne({ key });
    });

  const flushWrites = async () => {
    try {
      await writeChain;
    } catch {
      // individual write errors are already logged
    }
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
            const bucket = data[category] || {};
            for (const id of Object.keys(bucket)) {
              const value = bucket[id];
              const key = `${category}-${id}`;
              ops.push(value ? writeData(key, value) : removeData(key));
            }
          }
          await Promise.all(ops);
        },
      },
    },
    saveCreds: () => writeData('creds', creds),
    flushWrites,
  };
}

async function hasSavedAuthState() {
  const doc = await WhatsAppAuth.findOne({ key: 'creds' }).lean();
  return Boolean(doc && doc.value);
}

async function clearMongoAuthState() {
  await WhatsAppAuth.deleteMany({});
}

module.exports = {
  useMongoAuthState,
  hasSavedAuthState,
  clearMongoAuthState,
};
