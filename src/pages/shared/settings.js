import { initializeScreen } from '../../js/main.js';
initializeScreen('settings');

import { $$, byText, bind, announce, validate } from '../../js/components/ui.js';
import { readState, updateState } from '../../js/services/demo-store.js';

const fields = $$('main input');
const state = readState();
const saved = state.preferences;
if (saved) {
  fields.forEach((field,index) => {
    if (field.type === 'checkbox') field.checked = Boolean(saved[index]);
    else field.value = saved[index];
  });
}
bind(byText('button','Save Preferences'), () => {
  if (!validate(fields)) return;
  updateState({ preferences: fields.map(field => field.type === 'checkbox' ? field.checked : field.value) });
  announce('Preferences saved.');
});

