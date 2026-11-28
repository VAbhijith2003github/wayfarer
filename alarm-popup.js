document.querySelector('#alarm-label').textContent = new URLSearchParams(location.search).get('label') || 'Wayfarer alarm';
document.querySelector('button').onclick = () => window.wayfarerWindow.stopAlarmPopup();
