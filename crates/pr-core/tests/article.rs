use pr_core::testing::*;
use pr_core::*;

fn with_article(article: &str) -> TaskDraft {
    TaskDraft { article: Some(article.to_string()), ..draft("t", 1, 1) }
}

fn create(article: &str) -> Result<Option<String>, ValidationError> {
    Task::create(with_article(article), TaskId::new(), at(0)).map(|task| task.article)
}

#[test]
fn links_with_http_or_https_in_any_case_are_links() {
    for link in ["http://example.org", "https://example.org/a%20b?x=1#y", "HTTPS://Example.org/paper.pdf", "Http://10.0.0.1:8080/"] {
        assert_eq!(classify_article(link), Ok(Article::Link(link)), "{link}");
        assert_eq!(normalize_article(link), Ok(Some(link.to_string())), "{link}");
    }
}

#[test]
fn absolute_paths_of_every_form_are_files_on_any_system() {
    for path in [r"C:\Artigos\Meu artigo.pdf", "d:/artigos/a.pdf", "/home/ana/a.pdf"] {
        assert_eq!(classify_article(path), Ok(Article::File(path)), "{path}");
        assert_eq!(normalize_article(path), Ok(Some(path.to_string())), "{path}");
    }
}

#[test]
fn every_reading_extension_is_accepted_in_any_case() {
    for extension in ["pdf", "epub", "doc", "docx", "odt", "pptx", "txt", "md", "html", "htm"] {
        for path in [format!("C:\\a.{extension}"), format!("C:\\a.{}", extension.to_uppercase())] {
            assert_eq!(classify_article(&path), Ok(Article::File(&path)), "{path}");
        }
        assert!(ARTICLE_EXTENSIONS.contains(&extension), "{extension}");
    }
    assert_eq!(ARTICLE_EXTENSIONS.len(), 10);
}

#[test]
fn programs_scripts_shortcuts_and_unlisted_files_are_refused() {
    for path in [
        r"C:\a.exe",
        r"C:\a.bat",
        r"C:\a.lnk",
        r"C:\a.pdf.exe",
        r"C:\a.pdf ",
        r"C:\a",
        r"C:\artigo.pdf\instalar",
        r"C:\pdf",
        "/usr/bin/sh",
    ] {
        assert_eq!(classify_article(path), Err(ArticleError::UnsupportedType), "{path}");
    }
}

#[test]
fn control_characters_cannot_disguise_the_real_extension() {
    for text in ["C:\\a.exe\0.pdf", "C:\\a\n.pdf", "https://example.org/\0"] {
        assert_eq!(classify_article(text), Err(ArticleError::Unrecognized), "{text:?}");
    }
}

#[test]
fn links_with_whitespace_or_backslashes_are_refused() {
    for link in [r"https://\\host\a.exe", r"https://example.org\a.pdf", "https://example.org x.exe", "http://example.org/a\u{a0}b"] {
        assert_eq!(classify_article(link), Err(ArticleError::InvalidLink), "{link}");
        assert_eq!(create(link), Err(ValidationError::InvalidArticle(ArticleError::InvalidLink)), "{link}");
    }
}

#[test]
fn windows_paths_with_a_colon_past_the_prefix_are_refused() {
    for path in [r"C:\a.exe:x.pdf", "C:/a.exe:x.pdf", r"C:\pasta:x\a.pdf"] {
        assert_eq!(classify_article(path), Err(ArticleError::Unrecognized), "{path}");
    }
    let posix = "/home/ana/Aula 10:30.pdf";
    assert_eq!(classify_article(posix), Ok(Article::File(posix)));
}

#[test]
fn relative_paths_are_refused_as_incomplete() {
    for path in ["artigo.pdf", r"Artigos\a.pdf", "./a.pdf", r"..\a.exe", "C:artigo.pdf", "C:", r"\a.pdf", "www.example.org/a"] {
        assert_eq!(classify_article(path), Err(ArticleError::RelativePath), "{path}");
    }
}

#[test]
fn other_schemes_and_loose_text_are_refused() {
    for text in [
        "file:///C:/a.pdf",
        "javascript:alert(1)",
        "mailto:ana@example.org",
        "ftp://example.org/a.pdf",
        "http://",
        "https://",
        "https:///a.pdf",
        "http:// example.org",
        "http:example.org",
        "o artigo do Foucault",
    ] {
        assert_eq!(classify_article(text), Err(ArticleError::Unrecognized), "{text}");
    }
}

#[test]
fn network_paths_are_refused_on_every_way_in() {
    let refused = ArticleError::NetworkPath;
    for path in [
        r"\\servidor\pasta\a.pdf",
        "//servidor/pasta/a.pdf",
        r"\/servidor\a.pdf",
        r"/\servidor\a.pdf",
        r"\\?\C:\a.pdf",
        r"\\?\UNC\servidor\pasta\a.pdf",
        r"\\.\C:\a.pdf",
        "//./C:/a.pdf",
        r"\\servidor\pasta\a.exe",
        r"\\servidor\pasta\a.exe:x.pdf",
        r"\\servidor",
        r"\\",
    ] {
        assert_eq!(classify_article(path), Err(refused), "{path}");
        assert_eq!(normalize_article(path), Err(refused), "{path}");
        assert_eq!(normalize_article(&format!(" \"{path}\" ")), Err(refused), "{path}");
        assert_eq!(create(path), Err(ValidationError::InvalidArticle(refused)), "{path}");
    }
}

#[test]
fn normalizing_trims_spaces_and_one_pair_of_quotes() {
    let path = r"C:\Meus Artigos\a.pdf";
    for raw in [format!("  {path}  "), format!("\"{path}\""), format!("  \"{path}\"\t")] {
        assert_eq!(normalize_article(&raw), Ok(Some(path.to_string())), "{raw}");
    }
    assert_eq!(normalize_article(&format!("\"\"{path}\"\"")), Err(ArticleError::Unrecognized));
    assert!(normalize_article(&format!("\"{path}")).is_err());
}

#[test]
fn blank_text_means_no_article() {
    for raw in ["", "   ", "\"\"", " \"  \" "] {
        assert_eq!(normalize_article(raw), Ok(None), "{raw:?}");
        assert_eq!(create(raw), Ok(None), "{raw:?}");
    }
    assert_eq!(make(draft("t", 1, 1), 0).article, None);
}

#[test]
fn errors_explain_in_portuguese() {
    assert_eq!(
        ArticleError::UnsupportedType.to_string(),
        "Tipo de arquivo não aceito. Use PDF, EPUB, DOC, DOCX, ODT, PPTX, TXT, MD ou HTML, ou um link que comece com http:// ou https://."
    );
    assert_eq!(
        ArticleError::RelativePath.to_string(),
        "Caminho incompleto. Use o caminho completo do arquivo, como C:\\Artigos\\artigo.pdf, ou um link que comece com http:// ou https://."
    );
    assert_eq!(
        ArticleError::Unrecognized.to_string(),
        "Isso não é um caminho de arquivo nem um link. Use o caminho completo do arquivo ou um link que comece com http:// ou https://."
    );
    assert_eq!(
        ArticleError::NetworkPath.to_string(),
        "Caminho de rede não é aceito. Copie o arquivo para o computador e use o caminho local."
    );
    assert_eq!(
        ArticleError::InvalidLink.to_string(),
        "Link inválido: ele não pode ter espaços nem barras invertidas. Copie o endereço inteiro do navegador."
    );
    assert_eq!(ValidationError::InvalidArticle(ArticleError::UnsupportedType).to_string(), ArticleError::UnsupportedType.to_string());
}

#[test]
fn creating_and_editing_store_the_normalized_article() {
    let mut task = make(with_article(" \"C:\\a.pdf\" "), 0);
    assert_eq!(task.article.as_deref(), Some(r"C:\a.pdf"));
    task.update(with_article(" https://example.org ")).unwrap();
    assert_eq!(task.article.as_deref(), Some("https://example.org"));
    task.update(draft("t", 1, 1)).unwrap();
    assert_eq!(task.article, None);
}

#[test]
fn creating_and_editing_refuse_an_invalid_article() {
    let refused = ValidationError::InvalidArticle(ArticleError::UnsupportedType);
    assert_eq!(create(r"C:\a.exe"), Err(refused));
    let mut task = make(with_article("https://example.org"), 0);
    let before = task.clone();
    assert_eq!(task.update(with_article(r"C:\a.exe")), Err(refused));
    assert_eq!(task, before);
}

#[test]
fn validating_stored_data_keeps_the_article_as_it_came() {
    for stored in [r"C:\virus.exe", "  \"C:\\a.pdf\"  ", "qualquer coisa"] {
        let mut task = make(draft("t", 1, 1), 0);
        task.article = Some(stored.to_string());
        assert_eq!(task.validated_keeping_article_as_given().unwrap().article.as_deref(), Some(stored));
    }
}

#[test]
fn validating_stored_data_drops_a_blank_article() {
    for stored in ["", "   ", "\t\n", "\"\"", " \"  \" "] {
        let mut task = make(draft("t", 1, 1), 0);
        task.article = Some(stored.to_string());
        assert_eq!(task.validated_keeping_article_as_given().unwrap().article, None, "{stored:?}");
    }
}

#[test]
fn article_travels_in_the_task_json_and_may_be_absent() {
    let task = make(with_article("https://example.org"), 0);
    let mut json = serde_json::to_value(&task).unwrap();
    assert_eq!(json["article"], "https://example.org");
    json.as_object_mut().unwrap().remove("article");
    assert_eq!(serde_json::from_value::<Task>(json).unwrap().article, None);
    let parsed: TaskDraft = serde_json::from_str(r#"{"article":"https://example.org"}"#).unwrap();
    assert_eq!(parsed.article.as_deref(), Some("https://example.org"));
}
