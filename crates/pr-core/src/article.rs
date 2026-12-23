use std::fmt;

pub const ARTICLE_EXTENSIONS: [&str; 10] = ["pdf", "epub", "doc", "docx", "odt", "pptx", "txt", "md", "html", "htm"];

const EXTENSION_ALIASES: [&str; 1] = ["htm"];
const LINK_SCHEMES: [&str; 2] = ["http://", "https://"];
const SEPARATORS: [char; 2] = ['/', '\\'];
const QUOTE: char = '"';

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Article<'a> {
    Link(&'a str),
    File(&'a str),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ArticleError {
    UnsupportedType,
    RelativePath,
    Unrecognized,
    InvalidLink,
    NetworkPath,
}

impl fmt::Display for ArticleError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::UnsupportedType => write!(
                f,
                "Tipo de arquivo não aceito. Use {}, ou um link que comece com http:// ou https://.",
                extension_names()
            ),
            Self::RelativePath => write!(
                f,
                "Caminho incompleto. Use o caminho completo do arquivo, como C:\\Artigos\\artigo.pdf, ou um link que comece com http:// ou https://."
            ),
            Self::Unrecognized => write!(
                f,
                "Isso não é um caminho de arquivo nem um link. Use o caminho completo do arquivo ou um link que comece com http:// ou https://."
            ),
            Self::InvalidLink => write!(f, "Link inválido: ele não pode ter espaços nem barras invertidas. Copie o endereço inteiro do navegador."),
            Self::NetworkPath => write!(f, "Caminho de rede não é aceito. Copie o arquivo para o computador e use o caminho local."),
        }
    }
}

impl std::error::Error for ArticleError {}

pub fn normalize_article(raw: &str) -> Result<Option<String>, ArticleError> {
    let trimmed = raw.trim();
    let text = trimmed.strip_prefix(QUOTE).and_then(|rest| rest.strip_suffix(QUOTE)).unwrap_or(trimmed).trim();
    if text.is_empty() {
        return Ok(None);
    }
    classify_article(text)?;
    Ok(Some(text.to_string()))
}

pub fn classify_article(text: &str) -> Result<Article<'_>, ArticleError> {
    if text.chars().any(char::is_control) {
        Err(ArticleError::Unrecognized)
    } else if let Some(address) = link_address(text) {
        if !starts_with_host(address) {
            Err(ArticleError::Unrecognized)
        } else if address.contains(is_forbidden_in_link) {
            Err(ArticleError::InvalidLink)
        } else {
            Ok(Article::Link(text))
        }
    } else if is_network_path(text) {
        Err(ArticleError::NetworkPath)
    } else if is_absolute_path(text) {
        if has_stray_colon(text) {
            Err(ArticleError::Unrecognized)
        } else if has_reading_extension(text) {
            Ok(Article::File(text))
        } else {
            Err(ArticleError::UnsupportedType)
        }
    } else if is_relative_path(text) {
        Err(ArticleError::RelativePath)
    } else {
        Err(ArticleError::Unrecognized)
    }
}

fn link_address(text: &str) -> Option<&str> {
    LINK_SCHEMES.iter().find_map(|scheme| {
        let prefix = text.get(..scheme.len())?;
        prefix.eq_ignore_ascii_case(scheme).then(|| &text[scheme.len()..])
    })
}

fn starts_with_host(address: &str) -> bool {
    address.chars().next().is_some_and(|first| !first.is_whitespace() && !['/', '?', '#'].contains(&first))
}

fn is_forbidden_in_link(character: char) -> bool {
    character.is_whitespace() || character == '\\'
}

fn has_stray_colon(path: &str) -> bool {
    after_drive(path).is_some_and(|rest| rest.contains(':'))
}

fn is_network_path(text: &str) -> bool {
    text.strip_prefix(SEPARATORS).is_some_and(|rest| rest.starts_with(SEPARATORS))
}

fn is_absolute_path(text: &str) -> bool {
    text.starts_with('/') || after_drive(text).is_some_and(|path| path.starts_with(SEPARATORS))
}

fn is_relative_path(text: &str) -> bool {
    after_drive(text).is_some() || (!text.contains(':') && (text.contains(SEPARATORS) || has_reading_extension(text)))
}

fn after_drive(text: &str) -> Option<&str> {
    let mut chars = text.chars();
    let letter = chars.next()?;
    let colon = chars.next()?;
    (letter.is_ascii_alphabetic() && colon == ':').then_some(chars.as_str())
}

fn has_reading_extension(text: &str) -> bool {
    text.rsplit_once('.').is_some_and(|(_, extension)| ARTICLE_EXTENSIONS.iter().any(|known| extension.eq_ignore_ascii_case(known)))
}

fn extension_names() -> String {
    let names: Vec<String> = ARTICLE_EXTENSIONS
        .iter()
        .filter(|extension| !EXTENSION_ALIASES.contains(extension))
        .map(|extension| extension.to_uppercase())
        .collect();
    match names.split_last() {
        Some((last, others)) => format!("{} ou {last}", others.join(", ")),
        None => String::new(),
    }
}
