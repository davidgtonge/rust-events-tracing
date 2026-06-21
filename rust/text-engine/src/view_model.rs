use crate::state::AppState;
use serde::{Deserialize, Serialize};

#[cfg_attr(feature = "typegen", derive(ts_rs::TS))]
#[cfg_attr(feature = "typegen", ts(rename_all = "camelCase"))]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewModel {
    pub text: String,
}

pub fn select_view_model(state: &AppState) -> ViewModel {
    ViewModel {
        text: state.text.clone(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mirrors_state_text() {
        let mut state = AppState::initial();
        state.text.push_str("hello");
        let vm = select_view_model(&state);
        assert_eq!(vm.text, "hello");
    }
}
