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
