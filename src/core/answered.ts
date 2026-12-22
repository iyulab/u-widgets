import type { UWidgetAction, UWidgetSpec } from './types.js';

/**
 * Whether an input widget (form · confirm · actions) still takes input, and which action was already chosen.
 *
 * `options.interactive: false` draws an input that has been answered — kept in a conversation or an activity feed and
 * drawn again from the same spec: nothing can be changed or pressed and no event is sent. `options.chosen` names the
 * action the person took (its `action`, as the host received it in the event), drawn pressed.
 */
export interface AnsweredState {
  interactive: boolean;
  chosen?: string;
}

export function answeredState(spec: UWidgetSpec | null | undefined): AnsweredState {
  const options = (spec?.options ?? {}) as Record<string, unknown>;
  const chosen = typeof options.chosen === 'string' ? options.chosen : undefined;
  return { interactive: options.interactive !== false, chosen };
}

/** How one action button of an input widget is drawn: off when the widget is answered or the action is, and — once
 *  answered with a choice — pressed or not (a pressed button reads as the answer to a screen reader). */
export function actionButtonState(action: UWidgetAction, state: AnsweredState): { disabled: boolean; pressed?: 'true' | 'false' } {
  const disabled = Boolean(action.disabled) || !state.interactive;
  if (state.interactive || state.chosen === undefined) return { disabled };
  return { disabled, pressed: action.action === state.chosen ? 'true' : 'false' };
}
