sap.ui.define([
  'sap/m/MessageBox',
  'sap/m/MessageToast'
], function (MessageBox, MessageToast) {
  'use strict';

  return {
    onPullFromMailbox: function () {
      MessageToast.show('Connecting to mailbox...');

      // Fetch CSRF token, then call the OData unbound action
      fetch('/odata/v4/ingestion/', {
        method: 'HEAD',
        credentials: 'include',
        headers: { 'X-CSRF-Token': 'fetch' }
      }).then(function (tokenRes) {
        var csrf = tokenRes.headers.get('x-csrf-token') || '';
        return fetch('/odata/v4/ingestion/pullFromMailbox', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrf
          },
          body: '{}'
        });
      }).then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) { throw new Error(t || res.statusText); });
        }
        return res.json();
      }).then(function (data) {
        var sMsg = (data && data.value) || 'Mailbox pull complete';
        MessageBox.information(sMsg);
      }).catch(function (err) {
        MessageBox.error(err.message || 'Failed to pull from mailbox');
      });
    }
  };
});
