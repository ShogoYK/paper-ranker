use pr_core::*;

fn draft(name: &str, color: &str) -> TagDraft {
    TagDraft { name: name.to_string(), color: color.to_string() }
}

fn create(name: &str, color: &str) -> Result<Tag, TagError> {
    Tag::create(draft(name, color), TagId::new())
}

#[test]
fn name_is_trimmed() {
    assert_eq!(create("  Sociologia  ", "#7FA7D9").unwrap().name, "Sociologia");
}

#[test]
fn blank_name_is_refused() {
    assert_eq!(create("   ", "#7FA7D9"), Err(TagError::EmptyName));
}

#[test]
fn name_up_to_40_chars_is_accepted_and_41_refused() {
    let forty = "á".repeat(40);
    assert_eq!(create(&forty, "#7FA7D9").unwrap().name, forty);
    assert_eq!(create(&"á".repeat(41), "#7FA7D9"), Err(TagError::NameTooLong));
}

#[test]
fn lowercase_hex_is_stored_uppercase() {
    assert_eq!(create("Teoria", "#cdc3e6").unwrap().color, "#CDC3E6");
    assert_eq!(Tag::extra("#2f5d8a").unwrap().color, "#2F5D8A");
}

#[test]
fn malformed_colors_are_refused() {
    for color in ["#abc", "CDC3E6", " #CDC3E6", "#GGGGGG", "#CDC3E60", ""] {
        assert_eq!(create("Teoria", color), Err(TagError::InvalidColor), "{color:?}");
    }
}

#[test]
fn extra_has_fixed_id_and_name() {
    let extra = Tag::extra(EXTRA_TAG_COLOR).unwrap();
    assert_eq!(extra.id, TagId::EXTRA);
    assert_eq!(extra.name, "Conhecimento extra");
    assert_eq!(extra.color, "#CDC3E6");
    assert!(extra.is_system());
    assert!(!create("Teoria", "#B39DDB").unwrap().is_system());
}

#[test]
fn duplicate_name_ignores_case() {
    let tags = vec![Tag::extra(EXTRA_TAG_COLOR).unwrap(), create("Sociologia", "#7FA7D9").unwrap()];
    assert_eq!(refuse_duplicate_name(&tags, "sociologia", None), Err(TagError::DuplicateName));
    assert_eq!(refuse_duplicate_name(&tags, "CONHECIMENTO EXTRA", None), Err(TagError::DuplicateName));
    assert_eq!(refuse_duplicate_name(&tags, "Ética", None), Ok(()));
}

#[test]
fn duplicate_check_skips_the_tag_itself() {
    let sociologia = create("Sociologia", "#7FA7D9").unwrap();
    let tags = vec![sociologia.clone()];
    assert_eq!(refuse_duplicate_name(&tags, "SOCIOLOGIA", Some(sociologia.id)), Ok(()));
}

#[test]
fn error_messages_are_in_portuguese() {
    assert_eq!(TagError::EmptyName.to_string(), "Dê um nome à tag.");
    assert_eq!(TagError::NameTooLong.to_string(), "O nome da tag pode ter até 40 caracteres.");
    assert_eq!(TagError::DuplicateName.to_string(), "Já existe uma tag com esse nome.");
    assert_eq!(TagError::InvalidColor.to_string(), "A cor precisa estar no formato #RRGGBB.");
    assert_eq!(TagError::SystemTag.to_string(), "A tag Conhecimento extra não pode ser renomeada nem excluída.");
    assert_eq!(TagError::NotFound(TagId::new()).to_string(), "Essa tag não existe mais.");
}

mod library {
    use pr_core::testing::*;
    use pr_core::*;

    fn library() -> (Library<MemoryStore>, MemoryStore) {
        let store = MemoryStore::default();
        (Library::new(store.clone()), store)
    }

    fn commits(store: &MemoryStore) -> usize {
        store.state.borrow().commits
    }

    fn tag_named(snapshot: &Snapshot, name: &str) -> Tag {
        snapshot.tags.iter().find(|t| t.name == name).cloned().unwrap()
    }

    fn with_tag(lib: &mut Library<MemoryStore>, name: &str) -> TagId {
        tag_named(&lib.create_tag(tag(name, "#7FA7D9")).unwrap(), name).id
    }

    #[test]
    fn snapshot_starts_with_extra_only() {
        let (lib, _) = library();
        assert_eq!(lib.snapshot().unwrap().tags, vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()]);
    }

    #[test]
    fn create_tag_appears_in_snapshot() {
        let (mut lib, store) = library();
        let s = lib.create_tag(tag("  Sociologia ", "#7fa7d9")).unwrap();
        let created = tag_named(&s, "Sociologia");
        assert_eq!(created.color, "#7FA7D9");
        assert_eq!(commits(&store), 1);
        assert_eq!(lib.snapshot().unwrap(), s);
    }

    #[test]
    fn invalid_tag_writes_nothing() {
        let (mut lib, store) = library();
        assert!(matches!(lib.create_tag(tag("", "#7FA7D9")), Err(LibraryError::Tag(TagError::EmptyName))));
        assert!(matches!(lib.create_tag(tag("Teoria", "#abc")), Err(LibraryError::Tag(TagError::InvalidColor))));
        assert!(matches!(lib.create_tag(tag("conhecimento EXTRA", "#7FA7D9")), Err(LibraryError::Tag(TagError::DuplicateName))));
        assert_eq!(commits(&store), 0);
    }

    #[test]
    fn update_tag_renames_and_recolors() {
        let (mut lib, _) = library();
        let id = with_tag(&mut lib, "Sociologia");
        let s = lib.update_tag(id, tag("Antropologia", "#2f5d8a")).unwrap();
        assert_eq!(s.tags.iter().find(|t| t.id == id).unwrap(), &Tag { id, name: "Antropologia".into(), color: "#2F5D8A".into() });
    }

    #[test]
    fn renaming_only_case_is_allowed() {
        let (mut lib, _) = library();
        let id = with_tag(&mut lib, "teoria");
        let s = lib.update_tag(id, tag("Teoria", "#7FA7D9")).unwrap();
        assert_eq!(s.tags.iter().find(|t| t.id == id).unwrap().name, "Teoria");
    }

    #[test]
    fn rename_to_existing_name_is_refused() {
        let (mut lib, store) = library();
        with_tag(&mut lib, "Metodologia");
        let id = with_tag(&mut lib, "Sociologia");
        let before = commits(&store);
        assert!(matches!(lib.update_tag(id, tag("METODOLOGIA", "#7FA7D9")), Err(LibraryError::Tag(TagError::DuplicateName))));
        assert_eq!(commits(&store), before);
    }

    #[test]
    fn extra_tag_accepts_only_color() {
        let (mut lib, _) = library();
        let s = lib.update_tag(TagId::EXTRA, tag(EXTRA_TAG_NAME, "#b39ddb")).unwrap();
        assert_eq!(s.tags.iter().find(|t| t.is_system()).unwrap(), &Tag::extra("#B39DDB").unwrap());
        assert!(matches!(lib.update_tag(TagId::EXTRA, tag("Extra", "#B39DDB")), Err(LibraryError::Tag(TagError::SystemTag))));
    }

    #[test]
    fn deleting_extra_is_refused() {
        let (mut lib, store) = library();
        assert!(matches!(lib.delete_tag(TagId::EXTRA), Err(LibraryError::Tag(TagError::SystemTag))));
        assert_eq!(commits(&store), 0);
    }

    #[test]
    fn delete_tag_removes_it_from_every_task_including_done() {
        let (mut lib, store) = library();
        let teoria = with_tag(&mut lib, "Teoria");
        let metodo = with_tag(&mut lib, "Metodologia");
        lib.create(TaskDraft { tags: [teoria, metodo].into(), ..draft("Artigo 1", 5, 4) }, at(0)).unwrap();
        let s = lib.create(TaskDraft { tags: [teoria].into(), ..draft("Antigo", 1, 1) }, at(1)).unwrap();
        let antigo = id_of(&s, "Antigo");
        lib.complete(antigo, at(2)).unwrap();
        let before = commits(&store);
        let s = lib.delete_tag(teoria).unwrap();
        assert_eq!(commits(&store), before + 1);
        assert!(s.tags.iter().all(|t| t.id != teoria));
        let artigo = s.queue.iter().find(|r| r.task.title == "Artigo 1").unwrap();
        assert_eq!(artigo.task.tags, [metodo].into());
        assert!(s.done[0].task.tags.is_empty());
    }

    #[test]
    fn unknown_tag_is_not_found() {
        let (mut lib, _) = library();
        let ghost = TagId::new();
        assert!(matches!(lib.delete_tag(ghost), Err(LibraryError::Tag(TagError::NotFound(id))) if id == ghost));
        assert!(matches!(lib.update_tag(ghost, tag("X", "#7FA7D9")), Err(LibraryError::Tag(TagError::NotFound(id))) if id == ghost));
    }

    #[test]
    fn task_with_unknown_tag_is_refused() {
        let (mut lib, store) = library();
        let ghost = TagId::new();
        let refused = lib.create(TaskDraft { tags: [ghost].into(), ..draft("A", 1, 1) }, at(0));
        assert!(matches!(refused, Err(LibraryError::Validation(ValidationError::UnknownTag(id))) if id == ghost));
        let s = lib.create(draft("A", 1, 1), at(0)).unwrap();
        let id = only_id(&s);
        let refused = lib.update(id, TaskDraft { tags: [ghost].into(), ..draft("A", 1, 1) });
        assert!(matches!(refused, Err(LibraryError::Validation(ValidationError::UnknownTag(_)))));
        assert_eq!(commits(&store), 1);
    }

    #[test]
    fn task_accepts_user_tags() {
        let (mut lib, _) = library();
        let teoria = with_tag(&mut lib, "Teoria");
        let s = lib.create(TaskDraft { tags: [teoria, TagId::EXTRA].into(), ..draft("A", 1, 1) }, at(0)).unwrap();
        assert_eq!(s.extras[0].task.tags, [teoria, TagId::EXTRA].into());
    }

    #[test]
    fn user_tags_do_not_change_queue_order() {
        let (mut lib, store) = library();
        let teoria = with_tag(&mut lib, "Teoria");
        let plain = snapshot(&monday());
        store.state.borrow_mut().tasks = monday()
            .into_iter()
            .enumerate()
            .map(|(i, mut t)| {
                if i % 2 == 0 {
                    t.tags.insert(teoria);
                }
                t
            })
            .collect();
        assert_eq!(titles(&lib.snapshot().unwrap().queue), titles(&plain.queue));
    }

    #[test]
    fn import_replaces_tags_in_one_commit() {
        let (mut lib, store) = library();
        let antiga = with_tag(&mut lib, "Antiga");
        let nova = Tag::create(tag("Nova", "#8CC5A3"), TagId::new()).unwrap();
        let task = Task::create(TaskDraft { tags: [nova.id].into(), ..draft("A", 1, 1) }, TaskId::new(), at(0)).unwrap();
        let backup = Backup { exported_at: at(5), tags: vec![Tag::extra("#2F5D8A").unwrap(), nova.clone()], tasks: vec![task] };
        let before = commits(&store);
        let s = lib.import(backup).unwrap();
        assert_eq!(commits(&store), before + 1);
        assert_eq!(s.tags.len(), 2);
        assert!(s.tags.contains(&nova) && s.tags.contains(&Tag::extra("#2F5D8A").unwrap()));
        assert!(s.tags.iter().all(|t| t.id != antiga));
    }

    #[test]
    fn export_carries_the_tags() {
        let (mut lib, _) = library();
        let s = lib.create_tag(tag("Teoria", "#B39DDB")).unwrap();
        assert_eq!(lib.export(at(5)).unwrap().tags, s.tags);
    }
}
