use crate::event::{AppEvent, UiTimingSample};
use crate::state::AppState;

pub fn reduce(state: &mut AppState, event: &AppEvent) {
    match event {
        AppEvent::UiTextChanged { text } => state.text = text.clone(),
        AppEvent::UiTimingSample {
            keydown_at_ms,
            encode_started_at_ms,
            sent_at_ms,
            main_received_at_ms,
            decode_started_at_ms,
            decode_ended_at_ms,
            patch_started_at_ms,
            patch_ended_at_ms,
            render_ended_at_ms,
            worker_started_at_ms,
            wasm_started_at_ms,
            wasm_ended_at_ms,
            worker_ended_at_ms,
            char_label,
            patch_count,
        } => state.timings.record(&UiTimingSample {
            keydown_at_ms: *keydown_at_ms,
            encode_started_at_ms: *encode_started_at_ms,
            sent_at_ms: *sent_at_ms,
            main_received_at_ms: *main_received_at_ms,
            decode_started_at_ms: *decode_started_at_ms,
            decode_ended_at_ms: *decode_ended_at_ms,
            patch_started_at_ms: *patch_started_at_ms,
            patch_ended_at_ms: *patch_ended_at_ms,
            render_ended_at_ms: *render_ended_at_ms,
            worker_started_at_ms: *worker_started_at_ms,
            wasm_started_at_ms: *wasm_started_at_ms,
            wasm_ended_at_ms: *wasm_ended_at_ms,
            worker_ended_at_ms: *worker_ended_at_ms,
            char_label: char_label.clone(),
            patch_count: *patch_count,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_text() {
        let mut state = AppState::initial();
        reduce(
            &mut state,
            &AppEvent::UiTextChanged {
                text: "ab".to_string(),
            },
        );
        assert_eq!(state.text, "ab");
    }
}
