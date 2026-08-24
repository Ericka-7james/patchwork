import { COMPONENT_CONTENT } from "../content/common/componentContent";

/**
 * Renders the shared PatchWork site footer.
 *
 * Footer copy is sourced from the centralized component content configuration
 * so branding and ownership information remain consistent across the app.
 *
 * @return {JSX.Element} Site-wide footer.
 */
function Footer() {
  const { brand, footer } = COMPONENT_CONTENT;

  return (
    <footer className="site-footer">
      <p>
        © {footer.copyrightYear} {brand.firstPart}
        {brand.secondPart} · {footer.owner}
      </p>
    </footer>
  );
}

export default Footer;
