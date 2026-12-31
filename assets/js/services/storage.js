/* Storage adapter: persistence and backup validation stay outside UI logic. */
(function (root) {
  'use strict';

  function readArray(key) {
    try {
      const raw = root.localStorage.getItem(key);
      const value = JSON.parse(raw || '[]');
      return Array.isArray(value) ? value : [];
    } catch (error) {
      console.warn('Could not read toolkit data:', key, error);
      return [];
    }
  }

  function validateRecordArray(value, label) {
    if (!Array.isArray(value)) throw new TypeError(label + ' must be a list.');
    value.forEach(function (record, index) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        throw new TypeError(label + ' item ' + (index + 1) + ' must be an object.');
      }
      if ((typeof record.id !== 'string' && typeof record.id !== 'number') || String(record.id).trim() === '') {
        throw new TypeError(label + ' item ' + (index + 1) + ' is missing a valid ID.');
      }
    });
    return value;
  }

  function writeArray(key, items) {
    try {
      validateRecordArray(items, key);
      root.localStorage.setItem(key, JSON.stringify(items));
      return true;
    } catch (error) {
      console.error('Could not save toolkit data:', key, error);
      root.alert('Your changes could not be saved. Check the record data and browser storage, then try again.');
      return false;
    }
  }

  function replaceArrays(entries) {
    const keys = Object.keys(entries || {});
    if (!keys.length) throw new TypeError('The backup contains no toolkit records.');

    keys.forEach(function (key) {
      validateRecordArray(entries[key], key);
    });

    const previous = {};
    keys.forEach(function (key) {
      previous[key] = root.localStorage.getItem(key);
    });

    try {
      keys.forEach(function (key) {
        root.localStorage.setItem(key, JSON.stringify(entries[key]));
      });
      return true;
    } catch (error) {
      keys.forEach(function (key) {
        try {
          if (previous[key] === null) root.localStorage.removeItem(key);
          else root.localStorage.setItem(key, previous[key]);
        } catch (rollbackError) {
          console.error('Could not restore storage after failed import:', key, rollbackError);
        }
      });
      throw new Error('The backup could not be saved. Existing data was restored where possible. Check available browser storage and try again.');
    }
  }

  root.ToolkitStorage = Object.freeze({
    readArray: readArray,
    writeArray: writeArray,
    validateRecordArray: validateRecordArray,
    replaceArrays: replaceArrays,
    adapter: 'localStorage'
  });
})(window);
