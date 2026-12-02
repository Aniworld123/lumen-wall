/*
 * LumenWall - activation gate
 *
 * The app asks for an access password before the control surface unlocks.
 * Only a salted SHA-256 digest is stored in the repository; the password itself
 * is never written to disk or to the source tree.
 */
(function () {
  'use strict';
  const LW = (window.LW = window.LW || {});

  const SALT = 'lumenwall.activation.v1:';
  const EXPECTED =
    '2204946b3308fa557abdcb9dc52bcf99eeb9e8197f9c129a7b49a4415adda89c';
  const CONTACT = 'ductin117@gmail.com';

  function toHex(buffer) {
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /** Hash with WebCrypto, falling back to the main process when unavailable. */
  async function hash(text) {
    const value = SALT + String(text || '');
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      try {
        const data = new TextEncoder().encode(value);
        return toHex(await window.crypto.subtle.digest('SHA-256', data));
      } catch (err) {
        /* fall through to IPC */
      }
    }
    if (window.lw && typeof window.lw.sha256 === 'function') {
      try {
        return await window.lw.sha256(value);
      } catch (err) {
        return null;
      }
    }
    return null;
  }

  const license = {
    CONTACT,
    async check(password) {
      if (!password) return false;
      const digest = await hash(password);
      return !!digest && digest === EXPECTED;
    },
    isActivated(state) {
      return !!(state && state.license && state.license.active === true);
    },
    activate(state) {
      state.license = { active: true, activatedAt: new Date().toISOString() };
      return state.license;
    },
    deactivate(state) {
      state.license = { active: false, activatedAt: null };
      return state.license;
    }
  };

  LW.license = license;
})();
