use pr_core::testing::*;
use pr_core::*;

fn requiring(prerequisite: &Task, title: &str, urgency: u8, importance: u8, minute: i64) -> Task {
    make(TaskDraft { prerequisites: [prerequisite.id].into(), ..draft(title, urgency, importance) }, minute)
}

#[test]
fn direct_prerequisite_inherits_from_dependent() {
    let p = make(draft("Paralelo", 1, 3), 0);
    let d = requiring(&p, "Artigo 1", 5, 4, 1);
    let eff = effective_attributes(&[p.clone(), d.clone()])[&p.id];
    assert_eq!((eff.urgency.value(), eff.urgency_source), (5, Some(d.id)));
    assert_eq!((eff.importance.value(), eff.importance_source), (4, Some(d.id)));
}

#[test]
fn indirect_prerequisite_inherits_from_the_original_source() {
    let a = make(draft("A", 1, 1), 0);
    let b = requiring(&a, "B", 1, 2, 1);
    let c = requiring(&b, "C", 5, 5, 2);
    let eff = effective_attributes(&[a.clone(), b.clone(), c.clone()]);
    assert_eq!((eff[&a.id].urgency.value(), eff[&a.id].urgency_source), (5, Some(c.id)));
    assert_eq!((eff[&a.id].importance.value(), eff[&a.id].importance_source), (5, Some(c.id)));
    assert_eq!(eff[&b.id].importance_source, Some(c.id));
}

#[test]
fn own_higher_value_is_kept_without_source() {
    let p = make(draft("P", 5, 5), 0);
    let d = requiring(&p, "D", 3, 2, 1);
    let eff = effective_attributes(&[p.clone(), d.clone()]);
    assert_eq!(eff[&p.id], Effective { urgency: p.urgency, urgency_source: None, importance: p.importance, importance_source: None });
    assert_eq!((eff[&d.id].urgency.value(), eff[&d.id].importance_source), (3, None));
}

#[test]
fn equal_donor_value_is_not_inherited() {
    let p = make(draft("P", 3, 4), 0);
    let d = requiring(&p, "D", 3, 4, 1);
    let eff = effective_attributes(&[p.clone(), d])[&p.id];
    assert_eq!((eff.urgency_source, eff.importance_source), (None, None));
}

#[test]
fn each_attribute_takes_its_own_maximum_donor() {
    let p = make(draft("P", 1, 1), 0);
    let d1 = requiring(&p, "D1", 5, 2, 1);
    let d2 = requiring(&p, "D2", 3, 5, 2);
    let eff = effective_attributes(&[p.clone(), d1.clone(), d2.clone()])[&p.id];
    assert_eq!((eff.urgency_source, eff.importance_source), (Some(d1.id), Some(d2.id)));
}

#[test]
fn tied_donors_resolve_to_the_oldest() {
    let p = make(draft("P", 1, 1), 0);
    let newer = requiring(&p, "Nova", 5, 5, 9);
    let older = requiring(&p, "Antiga", 5, 5, 3);
    let eff = effective_attributes(&[p.clone(), newer, older.clone()])[&p.id];
    assert_eq!((eff.urgency_source, eff.importance_source), (Some(older.id), Some(older.id)));
}

#[test]
fn done_dependent_and_done_link_stop_inheritance() {
    let p = make(draft("P", 1, 1), 0);
    let mut d = requiring(&p, "D", 5, 5, 1);
    d.complete(at(10)).unwrap();
    assert_eq!(effective_attributes(&[p.clone(), d])[&p.id].urgency_source, None);

    let a = make(draft("A", 1, 1), 0);
    let mut b = requiring(&a, "B", 1, 1, 1);
    b.complete(at(10)).unwrap();
    let c = requiring(&b, "C", 5, 5, 2);
    assert_eq!(effective_attributes(&[a.clone(), b, c])[&a.id].urgency.value(), 1);
}

#[test]
fn deleted_dependent_stops_inheritance() {
    let p = make(draft("P", 1, 1), 0);
    let d = requiring(&p, "D", 5, 5, 1);
    assert!(effective_attributes(&[p.clone(), d])[&p.id].urgency_source.is_some());
    let eff = effective_attributes(std::slice::from_ref(&p))[&p.id];
    assert_eq!((eff.urgency.value(), eff.urgency_source, eff.importance_source), (1, None, None));
}

#[test]
fn done_task_keeps_its_own_values() {
    let mut p = make(draft("P", 1, 1), 0);
    p.complete(at(5)).unwrap();
    let d = requiring(&p, "D", 5, 5, 1);
    let eff = effective_attributes(&[p.clone(), d])[&p.id];
    assert_eq!((eff.urgency.value(), eff.urgency_source, eff.importance.value()), (1, None, 1));
}

#[test]
fn in_progress_dependent_still_donates() {
    let p = make(draft("P", 1, 1), 0);
    let mut d = requiring(&p, "D", 5, 5, 1);
    d.start().unwrap();
    assert_eq!(effective_attributes(&[p.clone(), d.clone()])[&p.id].urgency_source, Some(d.id));
}

#[test]
fn stored_cycle_terminates_and_covers_every_task() {
    let mut a = make(draft("A", 1, 1), 0);
    let mut b = make(draft("B", 5, 5), 1);
    a.prerequisites.insert(b.id);
    b.prerequisites.insert(a.id);
    let eff = effective_attributes(&[a.clone(), b.clone()]);
    assert_eq!(eff.len(), 2);
    assert_eq!(eff[&a.id].urgency.value(), 5);
    assert_eq!(eff[&b.id].urgency_source, None);
}

#[test]
fn effective_serializes_in_camel_case() {
    let p = make(draft("P", 1, 1), 0);
    let json = serde_json::to_value(effective_attributes(std::slice::from_ref(&p))[&p.id]).unwrap();
    assert_eq!(json, serde_json::json!({ "urgency": 1, "urgencySource": null, "importance": 1, "importanceSource": null }));
}
