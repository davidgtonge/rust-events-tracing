use crate::state::AppState;
use crate::timing::TimingRecord;
use serde::{Deserialize, Serialize};

#[cfg_attr(feature = "typegen", derive(ts_rs::TS))]
#[cfg_attr(feature = "typegen", ts(rename_all = "camelCase"))]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimingRow {
    pub key: String,
    pub main_ms: f64,
    pub encode_ms: f64,
    pub to_worker_ms: f64,
    pub from_worker_ms: f64,
    pub wasm_ms: f64,
    pub shell_ms: f64,
    pub decode_ms: f64,
    pub patch_ms: f64,
    pub render_ms: f64,
    pub total_ms: f64,
    pub patch_count: u32,
    pub is_median: bool,
}

#[cfg_attr(feature = "typegen", derive(ts_rs::TS))]
#[cfg_attr(feature = "typegen", ts(rename_all = "camelCase"))]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewModel {
    pub text: String,
    pub timing_rows: Vec<TimingRow>,
}

pub fn select_view_model(state: &AppState) -> ViewModel {
    ViewModel {
        text: state.text.clone(),
        timing_rows: state
            .timings
            .rows_for_view()
            .into_iter()
            .map(timing_row_to_vm)
            .collect(),
    }
}

fn timing_row_to_vm(record: TimingRecord) -> TimingRow {
    let is_median = record.key == "median";
    TimingRow {
        key: record.key,
        main_ms: record.main_ms,
        encode_ms: record.encode_ms,
        to_worker_ms: record.to_worker_ms,
        from_worker_ms: record.from_worker_ms,
        wasm_ms: record.wasm_ms,
        shell_ms: record.shell_ms,
        decode_ms: record.decode_ms,
        patch_ms: record.patch_ms,
        render_ms: record.render_ms,
        total_ms: record.total_ms,
        patch_count: record.patch_count,
        is_median,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::event::AppEvent;
    use crate::update::reduce;

    #[test]
    fn timing_rows_project_from_state() {
        let mut state = AppState::initial();
        reduce(
            &mut state,
            &AppEvent::UiTimingSample {
                keydown_at_ms: 0.0,
                encode_started_at_ms: 0.0,
                sent_at_ms: 0.2,
                main_received_at_ms: 1.0,
                decode_started_at_ms: 1.0,
                decode_ended_at_ms: 1.1,
                patch_started_at_ms: 1.1,
                patch_ended_at_ms: 1.2,
                render_ended_at_ms: 1.5,
                worker_started_at_ms: 0.3,
                wasm_started_at_ms: 0.4,
                wasm_ended_at_ms: 0.6,
                worker_ended_at_ms: 0.6,
                char_label: "a".to_string(),
                patch_count: 1,
            },
        );
        let vm = select_view_model(&state);
        assert_eq!(vm.timing_rows.len(), 2);
        assert!(vm.timing_rows[0].is_median);
        assert_eq!(vm.timing_rows[1].key, "a");
        assert!((vm.timing_rows[1].to_worker_ms - 0.25).abs() < f64::EPSILON);
        assert!((vm.timing_rows[1].from_worker_ms - 0.25).abs() < f64::EPSILON);
    }
}
