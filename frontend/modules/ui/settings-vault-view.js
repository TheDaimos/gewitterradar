import {mountVaultSetup} from './settings-vault-setup.js?v=41443r1';
import {
  acquireSettingsSlot, releaseSettingsSlot, requestId, SettingsVaultClient,
} from '../core/settings-vault.js?v=41444r1';
import {APPLICATION_RELEASE} from '../../version.js?v=41444r1';

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const ERRORS = {
  settings_conflict: 'conflictError', settings_limit: 'limitError', settings_not_found: 'notFoundError',
  settings_pending: 'pendingError', settings_reload: 'reloadError', settings_schema: 'schemaError',
  settings_storage: 'storageError', settings_timeout: 'timeoutError', invalid_settings: 'invalidError',
  settings_profile_data: 'profileDataError', disconnected: 'offlineHelp', cannot_connect: 'offlineHelp',
  unknown_command: 'serviceMissing', vault_binding: 'bindingError',
};

const STYLE = '.gr-vault{display:grid;gap:12px;color:inherit}.gr-vault fieldset{display:grid;min-width:0;gap:8px;border:1px solid #cda96645;border-radius:12px;padding:10px;margin:0}.gr-vault legend{padding:0 6px;font-weight:700}.gr-vault :is(button,input,select){box-sizing:border-box;font:inherit;max-width:100%;min-height:38px;border:1px solid #cda96665;border-radius:8px;background:#17212d;color:#f5e6ca;padding:7px 10px}.gr-vault button{cursor:pointer;text-align:left;font-weight:650}.gr-vault button:disabled{opacity:.5;cursor:default}.gr-vault :focus-visible{outline:2px solid #efce86;outline-offset:2px}.gr-vault label,.gr-vault details[open]{display:grid;gap:6px}.gr-vault input[type=checkbox]{min-height:0;justify-self:start}.gr-vault .gr-vault-row{display:flex;flex-wrap:wrap;gap:8px}.gr-vault p{margin:0;overflow-wrap:anywhere}.gr-vault summary{cursor:pointer;padding:7px 0}.gr-vault [role=status]{color:#efce86}.gr-vault [role=alert]:empty{display:none}.gr-vault pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:12rem;overflow:auto}';

const DELETE_STYLE = '.gr-vault-delete-overlay{position:fixed;inset:0;z-index:2147483640;padding:16px;box-sizing:border-box;display:grid;place-items:center;background:#03070de8;backdrop-filter:blur(7px)}.gr-vault-delete-dialog{width:min(480px,100%);max-height:calc(100dvh - 32px);overflow:auto;display:grid;gap:12px;padding:22px;border:2px solid #d5ab68;border-radius:20px;background:linear-gradient(150deg,#283b48,#091722 78%);box-shadow:0 20px 70px #000b;color:#f5e6ca}.gr-vault-delete-dialog h3{margin:0;color:#f6d69d;font:25px Georgia,serif}.gr-vault-delete-dialog p{margin:0;line-height:1.55}.gr-vault-delete-dialog label{display:flex;align-items:flex-start;gap:9px}.gr-vault-delete-dialog input[type=text]{min-height:44px;width:100%;border:1px solid #cba35c;border-radius:9px;background:#102633;color:#f5e6ca;padding:9px}.gr-vault-delete-dialog input[type=checkbox]{width:22px;height:22px;flex-shrink:0;accent-color:#d6ad66}.gr-vault-delete-dialog .actions{display:flex;flex-wrap:wrap;gap:9px}.gr-vault-delete-dialog button{min-height:44px;flex:1 1 140px;border:1px solid #b68b52;border-radius:10px;background:#223745;color:#f5dfb2;padding:10px;cursor:pointer}.gr-vault-delete-dialog button[data-danger=true]{border-color:#f1a08b;color:#ffe1d9}.gr-vault-delete-dialog button:disabled{opacity:.45}.gr-vault-delete-dialog [role=alert]{color:#ffb5a2}.gr-vault-delete-dialog :focus-visible{outline:2px solid #f5d490;outline-offset:2px}';

function node(tag, content) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  return element;
}

function button(label, action) {
  const element = node('button', label);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function field(label, input) {
  const wrapper = node('label');
  wrapper.append(node('span', label), input);
  return wrapper;
}

function group(label, ...children) {
  const element = node('fieldset');
  element.append(node('legend', label), ...children);
  return element;
}

function disclosure(label, ...children) {
  const element = node('details');
  element.append(node('summary', label), ...children);
  return element;
}

function selectList(options, label) {
  const select = node('select');
  select.setAttribute('aria-label', label);
  for (const [value, text] of options) {
    const option = node('option', text);
    option.value = value;
    select.append(option);
  }
  return select;
}

function profileSelect(profiles, t) {
  return selectList(profiles.map(item => [item.id, item.name]), t('deviceProfile'));
}

function fileDownload(filename, text) {
  const link = node('a');
  const url = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function safeError(error, t) {
  return t(ERRORS[error?.code] || 'genericError');
}

function form(root, client, t) {
  const content = node('div');
  content.className = 'gr-vault';
  const status = node('p');
  status.setAttribute('role', 'status');
  const error = node('p');
  error.setAttribute('role', 'alert');
  const style = node('style', STYLE + DELETE_STYLE);
  root.replaceChildren(style, content);
  content.append(status, error);
  const update = () => {
    status.textContent = t(client?.status ?? 'local');
    if (client?.error) error.textContent = safeError(client.error, t);
    else if (client?.dirty && client.queueSaved === false) error.textContent = t('volatile');
    else if (!content.dataset.busy) error.textContent = '';
  };
  if (client) {
    root.vaultStatusCleanup?.();
    client.addEventListener('change', update);
    root.vaultStatusCleanup = () => client.removeEventListener('change', update);
  }
  update();
  const run = async operation => {
    if (content.dataset.busy) return;
    content.dataset.busy = 'true';
    error.textContent = '';
    const buttons = [...content.querySelectorAll('button:not(:disabled)')];
    buttons.forEach(element => { element.disabled = true; });
    try { await operation(); }
    catch (err) { error.textContent = safeError(err, t); }
    finally {
      delete content.dataset.busy;
      buttons.forEach(element => { element.disabled = false; });
    }
  };
  return {content, run, error};
}

const AREAS = [
  ['areaEye', /eye-bubble|premium-ui:v1:eye-hub/],
  ['areaWind', /wind-ui|wind-studio|premium-ui:v1:(?:weather-)?wind-/],
  ['areaTemperature', /temperature-ui|premium-ui:v1:(?:weather-)?(?:temperature|advection)-/],
  ['areaPrecipitation', /weather-(?:display|legend|engine)|premium-ui:v1:precipitation/],
  ['areaMap', /^(?!.*(?:eye-bubble|wind-ui|wind-studio|temperature-ui|weather-(?:display|legend|engine)|premium-ui:v1:)).*$/],
];

function changedAreas(keys, t) {
  return AREAS.filter(([, pattern]) => keys.some(key => pattern.test(key))).map(([key]) => t(key));
}

function compareFields(label, before, mine, server, rows, t) {
  if (JSON.stringify(before) === JSON.stringify(mine)) return;
  if ([before, mine, server].every(value => value == null || value?.constructor === Object)
      && [before, mine, server].some(value => value != null)) {
    for (const key of new Set([...Object.keys(before || {}), ...Object.keys(mine || {})])) {
      compareFields(label + ' / ' + key, before?.[key], mine?.[key], server?.[key], rows, t);
    }
    return;
  }
  const text = value => value === undefined ? '–' : typeof value === 'string' ? value : JSON.stringify(value);
  rows.push(label + '\n  ' + t('thisTab') + ': ' + text(mine) + '\n  ' + t('server') + ': ' + text(server));
}

function mountMenu(owner) {
  const root = owner.shadow?.getElementById('gr-vault-content');
  if (!root) return;
  const t = (key, vars) => owner._t('vault.' + key, vars);
  root.dataset.vaultLanguage = owner._languageValue();
  const title = root.parentElement.querySelector('.settings-section-title');
  if (title) title.textContent = t('title');
  const client = owner._settingsVault;
  const {content, run} = form(root, client, t);
  if (client?.localOnly) {
    content.append(node('p', t('localReadOnly')),
      button(t('connect'), () => location.reload()));
    return;
  }
  if (!client?.profile) return;
  const profile = client.profile;
  const reloadWith = chosen => {
    if (!client.binding || !client.bindingSaved) throw Object.assign(new Error(), {code: 'vault_binding'});
    client.select(chosen);
    if (!client.bindingSaved) throw Object.assign(new Error(), {code: 'vault_binding'});
    location.reload();
  };
  const edit = async action => {
    if (!await client.flush()) throw Object.assign(new Error(), {code: 'settings_pending'});
    await action();
  };
  const account = node('p', (client.hass.user.name || 'Home Assistant') + ' · ' + profile.name);
  const profileName = node('input');
  profileName.value = profile.name;
  profileName.maxLength = 64;
  content.append(group(t('myProfile'), account, ...(client.recovery ? [] : [
    field(t('displayName'), profileName),
    button(t('rename'), () => void run(() => edit(async () => {
      const {profile: renamed} = await client.call('rename', {
        profileId: profile.id, revision: client.revision, requestId: requestId(), name: profileName.value,
      });
      client.profile = renamed;
      client.revision = renamed.revision;
      await refreshProfiles();
      mountMenu(owner);
    }))),
  ])));

  const statusControls = node('div');
  const showConflict = () => {
    statusControls.replaceChildren();
    if (client.status === 'conflict') {
      statusControls.append(node('p', t('conflictHelp')));
      statusControls.append(button(t('compare'), () => void run(async () => {
        const {profile: remote} = await client.call('get', {profileId: client.profileId});
        const areas = changedAreas([...Object.keys(client.batch.changes), ...Object.keys(client.pending)], t);
        const description = node('p', areas.join(' · ') + ' · ' + t('serverVersion', {date: new Date(remote.updatedAt).toLocaleString(owner._locale())}));
        const rows = [];
        const decode = (key, raw) => raw == null ? undefined : client.jsonKeys.has(key) ? JSON.parse(raw) : raw;
        for (const key of new Set([...Object.keys(client.batch.changes), ...Object.keys(client.pending)])) {
          const initial = client.batch.changes[key] || client.pending[key];
          compareFields(key, decode(key, initial.before), decode(key, client.getItem(key)), remote.settings[key], rows, t);
        }
        statusControls.append(description, node('pre', rows.join('\n\n')));
        // Keep a recoverable copy of the local proposal before selecting either version.
        statusControls.append(button(t('backupMine'), () => fileDownload(
          'gewitterradar-pending.json',
          JSON.stringify({profile: client.profileId, changes: [client.batch?.changes, client.pending]}, null, 2),
        )));
      })));
      for (const [own, label] of [[false, t('useServer')], [true, t('useMine')]]) {
        statusControls.append(button(label, () => void run(async () => {
          if (!confirm(t(own ? 'confirmMine' : 'confirmServer'))) return;
          if (await client.resolveConflict(own)) location.reload();
        })));
      }
    } else if (client.status === 'reload') {
      statusControls.append(button(t('reload'), () => location.reload()));
    } else if (client.dirty && ['offline', 'error'].includes(client.status)) {
      statusControls.append(button(t('saveAgain'), () => void run(() => client.flush())));
    }
  };
  client.addEventListener('change', showConflict);
  const cleanStatus = root.vaultStatusCleanup;
  root.vaultStatusCleanup = () => {
    cleanStatus?.();
    client.removeEventListener('change', showConflict);
  };
  showConflict();
  content.append(statusControls);

  const german=/Deutsch|Boarisch|Platt|Sächs|Schwäb/i.test(owner._languageValue?.()||'Deutsch');
  const deleteLabels=german?{
    open:'Ausgewähltes Profil löschen …',
    active:'Das aktuell verwendete Profil kann nicht gelöscht werden. Bitte zuerst zu einem anderen Profil wechseln.',
    title:'Profil wirklich löschen?',
    note:'Nur dieses SettingsVault-Profil und dessen Sicherungen werden gelöscht. SQLite-Standorte bleiben unangetastet.',
    block:'Dieses Profil besitzt noch SQLite-Standortverknüpfungen. Weise die Orte zuerst einem anderen Profil zu und löse die alten Verknüpfungen ausdrücklich auf.',
    last:'Das letzte Profil muss erhalten bleiben.',
    type:'Zum Bestätigen den Profilnamen exakt eingeben:',
    checked:'Ich habe meine Profileinstellungen gegebenenfalls zuvor exportiert und bestätige das Löschen.',
    export:'Profil vorher exportieren',
    cancel:'Abbrechen',confirm:'Profil endgültig löschen',
    done:'Profil gelöscht und auf dem Server verifiziert.',
    issue:'Die Löschung wurde nicht bestätigt. Bitte prüfen und erneut versuchen.'
  }:{
    open:'Delete selected profile …',
    active:'The currently active profile cannot be deleted. Switch to another profile first.',
    title:'Delete this profile?',
    note:'Only this SettingsVault profile and its snapshots will be removed. SQLite locations remain untouched.',
    block:'This profile still has SQLite location links. Reassign them and explicitly unlink the old profile before deleting.',
    last:'The last profile must be kept.',
    type:'Enter the exact profile name to confirm:',
    checked:'I have exported any settings I want to keep and confirm the deletion.',
    export:'Export profile first',cancel:'Cancel',confirm:'Permanently delete profile',
    done:'Profile deleted and verified on the server.',
    issue:'Deletion was not confirmed. Check the profile and try again.'
  };
  let deleteOverlay=null;
  async function openDeleteDialog(selected){
    if(deleteOverlay||selected.id===client.profileId) return;
    if(!await client.flush())throw Object.assign(new Error(),{code:'settings_pending'});
    const preview=await client.call('delete_preview',{profileId:selected.id});
    if(preview?.profile?.id!==selected.id||preview.profile.revision!==selected.revision||
       !Number.isInteger(preview.linked_locations)||typeof preview.can_delete!=='boolean')
      throw Object.assign(new Error(),{code:'settings_storage'});
    const overlay=node('div');overlay.className='gr-vault-delete-overlay';
    const dialog=node('section');dialog.className='gr-vault-delete-dialog';
    dialog.setAttribute('role','alertdialog');dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-label',deleteLabels.title);dialog.tabIndex=-1;
    const heading=node('h3',deleteLabels.title);
    const explanation=node('p',selected.name+' · '+deleteLabels.note);
    const blocker=node('p',preview.linked_locations>0?
      (deleteLabels.block+' ('+preview.linked_locations+')'):
      (preview.can_delete?'':deleteLabels.last));
    blocker.setAttribute('role','alert');
    const exact=node('input');exact.type='text';exact.autocomplete='off';exact.maxLength=64;
    exact.setAttribute('aria-label',deleteLabels.type);
    const check=node('input');check.type='checkbox';
    const checkRow=node('label');checkRow.append(check,node('span',deleteLabels.checked));
    const actions=node('div');actions.className='actions';
    const exportBtn=button(deleteLabels.export,()=>void run(async()=>{
      const result=await client.call('export',{profileId:selected.id});
      fileDownload('gewitterradar-profil-'+selected.id+'.json',result.text);
    }));
    const previousFocus=content.ownerDocument.activeElement;
    const close=()=>{overlay.remove();deleteOverlay=null;previousFocus?.focus?.({preventScroll:true});};
    const cancel=button(deleteLabels.cancel,close);
    const confirmButton=button(deleteLabels.confirm,()=>void run(async()=>{
      if(!preview.can_delete||exact.value!==selected.name||!check.checked||
         client.profileId===selected.id||!deleteOverlay)return;
      const response=await client.call('delete',{
        profileId:selected.id,revision:selected.revision,
        name:selected.name,explicit:true,requestId:requestId()
      });
      if(response?.deleted_profile_id!==selected.id)
        throw Object.assign(new Error(),{code:'settings_storage'});
      const verified=await client.call('get');
      if(verified.profiles.some(p=>p.id===selected.id))
        throw Object.assign(new Error(),{code:'settings_storage'});
      client.profiles=verified.profiles;
      close();showProfiles();
      status.textContent=deleteLabels.done;
    }));
    confirmButton.dataset.danger='true';
    const update=()=>{confirmButton.disabled=!preview.can_delete||
      exact.value!==selected.name||!check.checked;};
    exact.addEventListener('input',update);check.addEventListener('change',update);
    actions.append(exportBtn,cancel,confirmButton);
    dialog.append(heading,explanation,blocker,node('p',deleteLabels.type),exact,checkRow,actions);
    overlay.append(dialog);
    overlay.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
      if(event.key==='Tab'){
        const controls=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
        if(!controls.length)return;
        const first=controls[0],last=controls[controls.length-1];
        const focused=dialog.ownerDocument.activeElement;
        if(event.shiftKey&&(focused===first||focused===dialog)){
          event.preventDefault();last.focus();
        }else if(!event.shiftKey&&focused===last){
          event.preventDefault();first.focus();
        }
      }
    });
    content.append(overlay);deleteOverlay=overlay;
    update();dialog.focus({preventScroll:true});
  }
  const management = group(t('manage'));
  const showProfiles = () => {
    const picker = profileSelect(client.profiles, t);
    const copyName = node('input');
    copyName.maxLength = 64;
    copyName.value = t('copySuffix', {name: profile.name});
    const scope = selectList([['', t('allSettings')], ...AREAS.map(([key], i) => [String(i), t(key)])], t('copyScope'));
    const copyFields = () => scope.value === '' ? {} : {
      keys: [...client.keys].filter(key => AREAS[Number(scope.value)][1].test(key)),
    };
    management.replaceChildren(node('legend', t('manage')), picker);
    if (client.recovery) return;
    management.append(
      button(deleteLabels.open, () => void run(async()=>{
        const selected=client.profiles.find(item=>item.id===picker.value);
        if(!selected||selected.id===client.profileId){
          error.textContent=deleteLabels.active;return;
        }
        await openDeleteDialog(selected);
      })),
      button(t('switch'), () => void run(() => edit(async () => {
        if (picker.value === client.profileId) return;
        if (!confirm(t('confirmLink'))) return;
        const {profile: chosen} = await client.call('get', {profileId: picker.value});
        reloadWith(chosen);
      }))),
      disclosure(t('copyOrDuplicate'), scope, field(t('copyName'), copyName),
        button(t('makeCopy'), () => void run(() => edit(async () => {
          await client.create('copy', {
            profileId: picker.value, name: copyName.value, ...copyFields(),
          }, {activate: false});
          showProfiles();
        }))),
        button(t('copyToDevice'), () => void run(() => edit(async () => {
          if (picker.value === client.profileId) return;
          if (!confirm(t('confirmCopy'))) return;
          const {profile: result} = await client.call('copy', {
            profileId: picker.value, targetId: client.profileId, revision: client.revision,
            requestId: requestId(), ...copyFields(),
          });
          reloadWith(result);
        }))),
      ),
    );
  };
  async function refreshProfiles() {
    const result = await client.call('get');
    client.profiles = result.profiles;
  }
  showProfiles();
  content.append(management);

  const backups = group(t('backupRestore'),
    button(t('exportThis'), () => void run(async () => {
      const {text} = await client.call('export', {profileId: client.profileId});
      fileDownload('gewitterradar-profil.json', text);
    })),
    button(t('exportAll'), () => void run(async () => {
      const {text} = await client.call('export');
      fileDownload('gewitterradar-profile.json', text);
    })),
  );
  if (!client.recovery) {
    const file = node('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    const preview = node('div');
    file.addEventListener('change', () => void run(async () => {
      preview.replaceChildren();
      const selected = file.files[0];
      if (!selected) return;
      if (selected.size > MAX_IMPORT_BYTES) throw Object.assign(new Error(), {code: 'settings_limit'});
      const text = await selected.text();
      const result = await client.call('import_preview', {text});
      const source = profileSelect(result.profiles, t);
      const info = node('p');
      const update = () => {
        const record = result.profiles.find(p => p.id === source.value);
        info.textContent = changedAreas(record.settingsKeys, t).join(' · ') || t('defaultSettings');
      };
      source.addEventListener('change', update);
      update();
      const target = selectList([['new', t('newIndependent')], ['current', t('currentDevice')]], t('importTarget'));
      preview.append(source, info, target, button(t('confirmImportButton'), () => void run(() => edit(async () => {
        if (target.value === 'current' && !confirm(t('confirmImport'))) return;
        const fields = {text, sha256: result.sha256, sourceId: source.value};
        if (target.value === 'current') {
          const {profile: imported} = await client.call('import_commit', {
            ...fields, requestId: requestId(), profileId: client.profileId, revision: client.revision,
          });
          reloadWith(imported);
        } else {
          await client.create('import_commit', fields, {activate: false});
          showProfiles();
          preview.replaceChildren(node('p', t('imported')));
        }
      }))));
    }));
    const snapshots = node('div');
    backups.append(field(t('reviewBackup'), file), preview,
      button(t('showSnapshots'), () => void run(async () => {
        const result = await client.call('snapshots', {profileId: client.profileId});
        snapshots.replaceChildren();
        if (!result.snapshots.length) {
          snapshots.append(node('p', t('noSnapshots')));
          return;
        }
        const list = selectList(result.snapshots.map(s => [s.id, new Date(s.createdAt).toLocaleString()]), t('snapshot'));
        snapshots.append(list, button(t('restore'), () => void run(() => edit(async () => {
          if (!confirm(t('confirmRestore'))) return;
          const {profile: restored} = await client.call('restore', {
            profileId: client.profileId, revision: client.revision, snapshotId: list.value, requestId: requestId(),
          });
          reloadWith(restored);
        }))));
      })), snapshots);
  }
  content.append(backups);
  const diagnostic = disclosure(t('advanced'),
    node('p', t('confirmed', {date: new Date(profile.updatedAt).toLocaleString(owner._locale())})),
    node('p', 'Schema ' + 1 + ' · Revision ' + profile.revision),
  );
  if (client.bindingSaved === false) diagnostic.append(node('p', t('bindingUnsaved')));
  if (client.migrationIssues?.length) {
    diagnostic.append(node('p', t('originalsSkipped', {areas: client.migrationIssues.join(', ')})));
    if (!client.recovery && Object.keys(client.legacy.values).length) {
      diagnostic.append(button(t('retryImport'), () => void run(() => edit(async () => {
        const {keys, issues} = await client.call('migration_preview', {legacy: client.legacy.values});
        if (!keys.length) throw Object.assign(new Error(), {code: 'invalid_settings'});
        const summary = t('importable', {count: keys.length});
        const partial = issues.length ? ' ' + t('partialAreas', {count: issues.length}) : '';
        if (!confirm(summary + partial + ' ' + t('confirmSeparate'))) return;
        await client.create('create', {name: t('browserImportSuffix', {name: profile.name.slice(0, 48)}).slice(0, 64), legacy: client.legacy.values}, {activate: false});
        showProfiles();
      }))));
    }
  }
  if (client.conflictArchive) diagnostic.append(button(t('exportConflict'), () => fileDownload(
    'gewitterradar-konflikt.json', JSON.stringify(client.conflictArchive, null, 2),
  )));
  if (Object.keys(client.legacy.values).length) diagnostic.append(button(t('exportLocal'), () => fileDownload(
    'gewitterradar-browser-recovery.json',
    JSON.stringify({format: 'gewitterradar.legacy-recovery', ...client.legacy}, null, 2),
  )));
  content.append(diagnostic);
}

export function installSettingsVault(Card, compatible) {
  const proto = Card.prototype;
  const setConfig = proto.setConfig;
  const {set: setHass} = Object.getOwnPropertyDescriptor(proto, 'hass');
  const connect = proto.connectedCallback;
  const disconnect = proto.disconnectedCallback;

  function renderHass(owner) {
    owner._vaultRenderedHass = owner._vaultHass;
    setHass.call(owner, owner._vaultHass);
  }

  function resume(owner) {
    if (owner._vaultActive || !owner.isConnected) return;
    owner._vaultActive = true;
    if (owner._vaultRenderedHass !== owner._vaultHass) renderHass(owner);
    const client = owner._settingsVault;
    if (client && !client.localOnly) {
      client.paused = false;
      client.schedule();
    }
    connect.call(owner);
  }

  function boot(owner) {
    if (!owner.isConnected || owner._vaultBooted || owner._vaultReloading) return;
    const client = owner._settingsVault;
    if (client && !client.profile && !client.localOnly) return;
    owner._vaultSetup?.remove();
    owner._vaultSetup = null;
    owner._vaultBooted = true;
    setConfig.call(owner, owner._vaultConfig);
    resume(owner);
    mountMenu(owner);
  }

  async function lookup(owner, retry = false) {
    const client = owner._settingsVault;
    const flight = client.start({retry});
    owner._vaultSetup?.present();
    await flight;
    if (owner._vaultReloading || owner._settingsVault !== client) return;
    owner._vaultSetup?.present();
    if (client.profile) boot(owner);
  }

  function initialize(owner) {
    const hass = owner._vaultHass;
    if (!owner.isConnected || !owner._vaultConfig || !hass || owner._vaultBooted || owner._vaultReloading) return;
    // Once a client owns startup, HA state churn may refresh its transport but
    // cannot restart profile resolution or replace the setup.
    if (owner._settingsVault) {
      boot(owner);
      return;
    }
    if (!hass.user?.id || typeof hass.callWS !== 'function') {
      if (hass.auth || hass.connection) return;
      boot(owner);
      return;
    }
    const slot = acquireSettingsSlot(owner, owner._vaultConfig, hass.user.id);
    const client = owner._settingsVault = new SettingsVaultClient(hass, slot, {compatible});
    client.paused = true;
    owner._vaultSetup = mountVaultSetup(owner, client, {
      retry: () => lookup(owner, true), boot: () => boot(owner),
      safeError: error => safeError(error, key => owner._t('vault.' + key)), fileDownload,
    });
    void lookup(owner);
  }

  proto._syncVaultLanguage = function() {
    const root = this.shadow?.getElementById('gr-vault-content');
    if (!this._vaultBooted || !root || root.dataset.vaultLanguage === this._languageValue()
        || root.querySelector('[data-busy="true"]')) return;
    mountMenu(this);
  };

  proto.setConfig = function(config) {
    this._vaultConfig = config || {};
    if (this._vaultReloading) return;
    if (this._vaultBooted) setConfig.call(this, this._vaultConfig);
    else initialize(this);
  };
  Object.defineProperty(proto, 'hass', {
    configurable: true,
    get() { return this._vaultHass; },
    set(hass) {
      if (this._vaultReloading) return;
      const user = hass?.user?.id;
      const previous = this._vaultHass?.user?.id;
      if (previous && !user) return;
      if (previous && previous !== user) {
        this._vaultReloading = true;
        this.style.visibility = 'hidden';
        this._settingsVault?.retire();
        location.reload();
        return;
      }
      this._vaultHass = hass;
      if (this._settingsVault) this._settingsVault.hass = hass;
      if (this._vaultActive) renderHass(this);
      else initialize(this);
    },
  });
  proto.connectedCallback = function() {
    this._vaultSetup?.connect();
    const client = this._settingsVault;
    if (client?.slot) {
      const slot = acquireSettingsSlot(this, this._vaultConfig, client.userId);
      if (slot !== client.slot) {
        releaseSettingsSlot(this, slot);
        client.binding = null;
        client.bindingSaved = false;
      }
    }
    if (this._vaultBooted && !this._vaultReloading) resume(this);
    else initialize(this);
  };
  proto.disconnectedCallback = function() {
    this._vaultSetup?.disconnect();
    const client = this._settingsVault;
    if (client) {
      releaseSettingsSlot(this, client.slot);
      client.paused = true;
      if (client.dirty && !client.retired) void client.flush();
    }
    if (this._vaultActive) {
      this._vaultActive = false;
      disconnect.call(this);
    }
  };
}

export function vaultModulesMatch(release, expected, diagnostics) {
  return release.moduleSetId === APPLICATION_RELEASE.moduleSetId
    && release.runtimeRevision === APPLICATION_RELEASE.runtimeRevision
    && diagnostics(expected).ok;
}
