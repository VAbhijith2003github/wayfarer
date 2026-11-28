'use strict';

const dateFieldSelector = 'input[type="date"], input[type="month"]';
const datePicker = document.createElement('div');
datePicker.className = 'wayfarer-date-picker';
datePicker.setAttribute('popover', 'auto');
datePicker.setAttribute('role', 'dialog');
datePicker.setAttribute('aria-label', 'Choose a date');
let datePickerInput;
let datePickerTrigger;
let pickerMonth;

function pickerDate(year, month, day = 1) {
  return new Date(year, month, day, 12);
}

function enhanceDateFields() {
  for (const input of document.querySelectorAll(dateFieldSelector)) {
    if (input.parentElement.classList.contains('date-field')) continue;
    const wrapper = document.createElement('span');
    wrapper.className = 'date-field';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'date-field-trigger';
    trigger.setAttribute('aria-label', input.type === 'month' ? 'Open month picker' : 'Open date picker');
    trigger.setAttribute('aria-haspopup', 'dialog');
    const icon = document.createElement('span');
    icon.className = 'date-field-icon';
    icon.setAttribute('aria-hidden', 'true');
    trigger.append(icon);
    input.before(wrapper);
    wrapper.append(input, trigger);
  }
  if (datePickerInput && !datePickerInput.isConnected) closeDatePicker(false);
}

function availablePickerValue(value) {
  return (!datePickerInput.min || value >= datePickerInput.min) &&
    (!datePickerInput.max || value <= datePickerInput.max);
}

function renderDatePicker() {
  const monthOnly = datePickerInput.type === 'month';
  const year = pickerMonth.getFullYear();
  const month = pickerMonth.getMonth();
  const today = dateKey(Date.now());
  const selected = datePickerInput.value;
  const monthName = pickerMonth.toLocaleDateString(undefined, { month: 'long' });
  const monthLabel = index => pickerDate(year, index).toLocaleDateString(undefined, { month: 'short' });
  const choice = (value, label, description) => `<button type="button" data-date-value="${value}"
    aria-label="${escapeHtml(description)}" aria-pressed="${value === selected}"
    ${!availablePickerValue(value) ? 'disabled' : ''} ${value === (monthOnly ? today.slice(0, 7) : today) ? 'data-picker-today' : ''}>${escapeHtml(label)}</button>`;
  const grid = monthOnly ?
    Array.from({length: 12}, (_, index) => choice(dateKey(pickerDate(year, index)).slice(0, 7), monthLabel(index), monthLabel(index) + ' ' + year)).join('') :
    Array.from({length: 7}, (_, index) => `<span class="date-picker-weekday">${escapeHtml(new Date(2024, 0, 7 + index).toLocaleDateString(undefined, { weekday: 'short' }))}</span>`).join('') +
    '<span aria-hidden="true"></span>'.repeat(pickerMonth.getDay()) +
    Array.from({length: pickerDate(year, month + 1, 0).getDate()}, (_, index) => {
      const date = pickerDate(year, month, index + 1);
      return choice(dateKey(date), String(index + 1), date.toLocaleDateString(undefined, { dateStyle: 'full' }));
    }).join('');
  window.wayfarerReact.render(datePicker, `<div class="date-picker-header">
    <button type="button" data-picker-step="-1" aria-label="Previous ${monthOnly ? 'year' : 'month'}">‹</button>
    ${monthOnly ? '' : `<select aria-label="Month" data-picker-month>${Array.from({length: 12}, (_, index) => `<option value="${index}" ${index === month ? 'selected' : ''}>${escapeHtml(monthLabel(index))}</option>`).join('')}</select>`}
    <input type="number" aria-label="Year" data-picker-year min="1900" max="9999" value="${year}">
    <button type="button" data-picker-step="1" aria-label="Next ${monthOnly ? 'year' : 'month'}">›</button>
    </div><div class="date-picker-grid ${monthOnly ? 'date-picker-months' : ''}" aria-label="${escapeHtml(monthOnly ? String(year) : monthName + ' ' + year)}">${grid}</div>
    <div class="date-picker-footer">
      <button type="button" data-date-value="${monthOnly ? today.slice(0, 7) : today}" ${availablePickerValue(monthOnly ? today.slice(0, 7) : today) ? '' : 'disabled'}>${monthOnly ? 'This month' : 'Today'}</button>
      ${['plannedDate', 'repeatEnd'].includes(datePickerInput.name) && !datePickerInput.required ? '<button type="button" data-date-value="">Clear</button>' : ''}
    </div>`);
}

function closeDatePicker(restoreFocus = true) {
  if (datePicker.matches(':popover-open')) datePicker.hidePopover();
  if (restoreFocus) datePickerTrigger?.focus({ preventScroll: true });
  datePickerInput = null;
  datePickerTrigger = null;
}

function openDatePicker(trigger) {
  closeDatePicker(false);
  datePickerTrigger = trigger;
  datePickerInput = trigger.previousElementSibling;
  const initial = datePickerInput.value || dateKey(Date.now());
  const [year, month] = initial.split('-').map(Number);
  pickerMonth = pickerDate(year, month - 1);
  (trigger.closest('dialog') ?? document.body).append(datePicker);
  renderDatePicker();
  datePicker.showPopover();
  const anchor = trigger.getBoundingClientRect();
  const bounds = datePicker.getBoundingClientRect();
  const top = anchor.bottom + bounds.height + 8 <= innerHeight ? anchor.bottom + 6 : anchor.top - bounds.height - 6;
  datePicker.style.top = Math.max(8, top) + 'px';
  datePicker.style.left = Math.max(8, Math.min(anchor.right - bounds.width, innerWidth - bounds.width - 8)) + 'px';
  (datePicker.querySelector('[aria-pressed="true"]:not(:disabled)') ??
    datePicker.querySelector('.date-picker-grid button:not(:disabled)') ?? datePicker.querySelector('button')).focus();
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('.date-field-trigger');
  if (trigger) openDatePicker(trigger);
});
datePicker.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control || !datePickerInput) return;
  if (control.hasAttribute('data-picker-step')) {
    const offset = Number(control.dataset.pickerStep);
    const monthOnly = datePickerInput.type === 'month';
    const next = pickerDate(pickerMonth.getFullYear() + (monthOnly ? offset : 0), pickerMonth.getMonth() + (monthOnly ? 0 : offset));
    if (next.getFullYear() < 1900 || next.getFullYear() > 9999) return;
    pickerMonth = next;
    renderDatePicker();
    datePicker.querySelector(`[data-picker-step="${offset}"]`).focus();
    return;
  }
  if (!control.hasAttribute('data-date-value')) return;
  const input = datePickerInput;
  const value = control.dataset.dateValue;
  closeDatePicker();
  if (value === input.value) return;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
});
datePicker.addEventListener('change', event => {
  const control = event.target;
  const year = Number(datePicker.querySelector('[data-picker-year]').value);
  if (!Number.isInteger(year) || year < 1900 || year > 9999) return;
  const month = Number(datePicker.querySelector('[data-picker-month]')?.value ?? pickerMonth.getMonth());
  pickerMonth = pickerDate(year, month);
  const selector = control.hasAttribute('data-picker-year') ? '[data-picker-year]' : '[data-picker-month]';
  renderDatePicker();
  datePicker.querySelector(selector)?.focus();
});
datePicker.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  closeDatePicker();
});

new MutationObserver(enhanceDateFields).observe(document.body, {childList: true, subtree: true});
enhanceDateFields();
