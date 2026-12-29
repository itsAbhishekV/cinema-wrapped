import mark from '../assets/wordmark.png';

/** The name as artwork, drawn in the current text colour. */
export const Wordmark = () => <span className="wordmark" role="img" aria-label="Aftercredits" style={{ maskImage: `url("${mark}")`, WebkitMaskImage: `url("${mark}")` }} />;
