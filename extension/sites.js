(() => {
  const sites = globalThis.LiBroadcastSites;
  const form = document.getElementById('addSite');
  const input = document.getElementById('siteAddress');
  const status = document.getElementById('siteStatus');
  const builtInList = document.getElementById('builtInSites');
  const additionalList = document.getElementById('additionalSites');
  let busy = false;
  let additionalOrigins = [];

  function showStatus(message, isError = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', isError);
  }

  function siteRow(origin, removable) {
    const row = document.createElement('li');
    const scope = document.createElement('span');
    scope.textContent = origin + '/broadcast';
    row.append(scope);
    if (removable) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + new URL(origin).hostname);
      remove.addEventListener('click', () => changeAccess(async () => {
        const permission = sites.permissionFor(origin);
        const removed = await chrome.permissions.remove(permission);
        if (!removed && await chrome.permissions.contains(permission)) {
          throw new Error('Chrome could not remove this site.');
        }
        showStatus('Site removed. Reload any open tabs on this site.');
      }));
      row.append(remove);
    }
    return row;
  }

  async function refreshSites() {
    const result = await chrome.runtime.sendMessage({ action: 'bc-sites:sync' });
    additionalOrigins = result?.ok ? result.origins : await sites.getAdditionalOrigins();
    additionalList.replaceChildren(...additionalOrigins.map(origin => siteRow(origin, true)));
    if (!result?.ok) throw new Error('Chrome could not apply the site list. Reopen this page to retry.');
  }

  async function changeAccess(change) {
    if (busy) return;
    busy = true;
    const submit = form.querySelector('button');
    submit.disabled = true;
    input.readOnly = true;
    additionalList.inert = true;
    try {
      if (change) await change();
      await refreshSites();
    } catch (error) {
      showStatus(error.message || 'Could not change site access.', true);
    } finally {
      submit.disabled = false;
      input.readOnly = false;
      additionalList.inert = false;
      busy = false;
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    const origin = sites.parseSiteOrigin(input.value);
    if (!origin) {
      showStatus('Enter an HTTPS domain or a URL under /broadcast.', true);
      return;
    }
    if (sites.builtInOrigins.includes(origin) || additionalOrigins.includes(origin)) {
      showStatus('This site is already listed.');
      return;
    }
    changeAccess(async () => {
      showStatus('Waiting for Chrome to confirm access to ' + new URL(origin).hostname + '…');
      if (await chrome.permissions.request(sites.permissionFor(origin))) {
        input.value = '';
        showStatus('Site added. Reload any open tabs on this site.');
      } else {
        showStatus('Site access was declined.');
      }
    });
  });

  builtInList.replaceChildren(...sites.builtInOrigins.map(origin => siteRow(origin, false)));
  chrome.permissions.onAdded.addListener(() => changeAccess());
  chrome.permissions.onRemoved.addListener(() => changeAccess());
  changeAccess();
})();
