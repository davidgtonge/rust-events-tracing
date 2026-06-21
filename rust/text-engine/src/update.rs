use crate::event::AppEvent;
use crate::state::AppState;

pub fn reduce(state: &mut AppState, event: &AppEvent) {
    match event {
        AppEvent::UiInputChanged { value } => state.text.push_str(value),
        AppEvent::UiBackspace => {
            state.text.pop();
        }
        AppEvent::UiClear => state.text.clear(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn append_and_backspace() {
        let mut state = AppState::initial();
        reduce(&mut state, &AppEvent::UiInputChanged { value: "a".to_string() });
        reduce(&mut state, &AppEvent::UiInputChanged { value: "b".to_string() });
        assert_eq!(state.text, "ab");
        reduce(&mut state, &AppEvent::UiBackspace);
        assert_eq!(state.text, "a");
    }
}
