/* Storage adapter: keeps persistence separate from UI logic. */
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
  function writeArray(key, items) {
    try {
      if (!Array.isArray(items)) throw new TypeError('Expected a list of records.');
      root.localStorage.setItem(key, JSON.stringify(items));
      return true;
    } catch (error) {
      console.error('Could not save toolkit data:', key, error);
      root.alert('Your changes could not be saved. Your browser storage may be full or unavailable. Export a backup and free some storage space, then try again.');
      return false;
    }
  }
  root.ToolkitStorage = Object.freeze({readArray: readArray, writeArray: writeArray, adapter: 'localStorage'});
})(window);
