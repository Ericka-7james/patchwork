import { useCallback, useEffect, useMemo, useState } from "react";

import { Link, useNavigate } from "react-router-dom";

import Header from "../components/Header";

import Footer from "../components/Footer";

import HarvardResume from "../components/resume/HarvardResume";

import { RESUME_GENERATOR_CONTENT } from "../content/pages/resumeGeneratorContent";

import { useAuth } from "../context/useAuth";

import { getResumeByUserId } from "../services/resumeService";

import {
  createResumeFilename,
  downloadResumeAsDocx,
  downloadResumeAsPdf,
} from "../services/resumeDownloadService";

import "./styles/ResumeGenerator.css";

const RESUME_EXPORT_ID = "harvard-resume-export";

function ResumeGenerator() {
  const navigate = useNavigate();

  const { user, profile, signOut } = useAuth();

  const [resume, setResume] = useState(null);

  const [isLoadingResume, setIsLoadingResume] = useState(true);

  const [resumeError, setResumeError] = useState("");

  const [fitReport, setFitReport] = useState(null);

  const [exportData, setExportData] = useState(null);

  const [downloadError, setDownloadError] = useState("");

  const [downloadingFormat, setDownloadingFormat] = useState("");

  const [logoutError, setLogoutError] = useState("");

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const firstName = profile?.first_name;

  const { intro, template, actions, loading, errors, routes } =
    RESUME_GENERATOR_CONTENT;

  const profileContact = useMemo(
    () => ({
      location: profile?.location ?? "",

      email: profile?.resume_email ?? "",

      phone: profile?.resume_phone ?? "",

      linkedin: profile?.linkedin ?? "",

      github: profile?.github ?? "",

      website: profile?.website ?? "",

      portfolio: profile?.portfolio ?? "",

      other: Array.isArray(profile?.contact_other) ? profile.contact_other : [],
    }),
    [profile]
  );

  useEffect(() => {
    if (!user?.id) {
      return undefined;
    }

    let isActive = true;

    async function loadResume() {
      setIsLoadingResume(true);

      setResumeError("");

      setFitReport(null);

      setExportData(null);

      setDownloadError("");

      try {
        const resumeData = await getResumeByUserId(user.id);

        if (!isActive) {
          return;
        }

        if (!resumeData?.parsed_data) {
          setResume(null);

          setResumeError(errors.missingResume);

          return;
        }

        setResume(resumeData);
      } catch (error) {
        if (isActive) {
          setResumeError(error.message || errors.loadFallback);
        }
      } finally {
        if (isActive) {
          setIsLoadingResume(false);
        }
      }
    }

    loadResume();

    return () => {
      isActive = false;
    };
  }, [user?.id, errors.loadFallback, errors.missingResume]);

  const handleFitChange = useCallback((nextReport) => {
    setFitReport(nextReport);
  }, []);

  const handleExportDataChange = useCallback((nextExportData) => {
    setExportData(nextExportData);
  }, []);

  function getDownloadFilename() {
    const resumeName =
      resume?.parsed_data?.name ||
      [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
      "Resume";

    return createResumeFilename(resumeName);
  }

  async function handleDownload(format) {
    setDownloadError("");

    if (!fitReport?.fits) {
      setDownloadError(
        "Review the resume before downloading. It still cannot safely fit within two pages."
      );

      return;
    }

    if (!exportData) {
      setDownloadError("The resume document is still being prepared.");

      return;
    }

    const filename = getDownloadFilename();

    setDownloadingFormat(format);

    try {
      if (format === "pdf") {
        await downloadResumeAsPdf({
          exportData,

          filename,
        });

        return;
      }

      if (format === "docx") {
        await downloadResumeAsDocx({
          exportData,

          filename,
        });
      }
    } catch (error) {
      setDownloadError(
        error.message || "Unable to download the resume. Please try again."
      );
    } finally {
      setDownloadingFormat("");
    }
  }

  async function handleLogout() {
    setLogoutError("");

    setIsLoggingOut(true);

    try {
      await signOut();

      navigate(routes.login, {
        replace: true,
      });
    } catch (error) {
      setLogoutError(error.message || errors.logoutFallback);

      setIsLoggingOut(false);
    }
  }

  const removedContent =
    fitReport &&
    (fitReport.removedSkillCategories?.length > 0 ||
      fitReport.removedProjectItems?.length > 0 ||
      fitReport.reducedExperienceBullets?.length > 0 ||
      fitReport.hiddenExperiences?.length > 0);

  const secondPagePercentage =
    fitReport?.pageCount === 2
      ? Math.round((fitReport.lastPageFillRatio ?? 0) * 100)
      : 0;

  const canDownload = Boolean(resume && fitReport?.fits && exportData);

  return (
    <div className="site-shell">
      <Header
        variant="app"
        firstName={firstName}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <main className="resume-generator-main">
        <section className="resume-generator-intro">
          <p className="eyebrow">{intro.eyebrow}</p>

          <h1>{intro.heading}</h1>

          <p>{intro.description}</p>
        </section>

        {isLoadingResume && (
          <div className="resume-generator-status" role="status">
            {loading.message}
          </div>
        )}

        {!isLoadingResume && resumeError && (
          <div className="resume-generator-alert" role="alert">
            {resumeError}
          </div>
        )}

        {!isLoadingResume && !resumeError && resume && (
          <section className="resume-generator-workspace">
            <div className="resume-generator-toolbar">
              <div className="resume-generator-template-copy">
                <p className="resume-generator-template-label">
                  {template.name}
                </p>

                <p className="resume-generator-template-description">
                  {template.description}
                </p>
              </div>

              <div className="resume-generator-toolbar-actions">
                {fitReport && (
                  <span className="resume-generator-page-count">
                    {fitReport.pageCount}{" "}
                    {fitReport.pageCount === 1 ? "page" : "pages"}
                  </span>
                )}

                <button
                  type="button"
                  className="button button-small button-outline resume-generator-download-button"
                  onClick={() => handleDownload("pdf")}
                  disabled={!canDownload || Boolean(downloadingFormat)}
                >
                  {downloadingFormat === "pdf"
                    ? "Creating PDF..."
                    : "Download PDF"}
                </button>

                <button
                  type="button"
                  className="button button-small button-outline resume-generator-download-button"
                  onClick={() => handleDownload("docx")}
                  disabled={!canDownload || Boolean(downloadingFormat)}
                >
                  {downloadingFormat === "docx"
                    ? "Creating DOCX..."
                    : "Download DOCX"}
                </button>

                <Link
                  to={routes.profile}
                  className="button button-small button-outline"
                >
                  {actions.backToProfile}
                </Link>
              </div>
            </div>

            <div className="resume-generator-preview">
              <HarvardResume
                exportId={RESUME_EXPORT_ID}
                parsedData={resume.parsed_data}
                profileContact={profileContact}
                onFitChange={handleFitChange}
                onExportDataChange={handleExportDataChange}
              />
            </div>

            {downloadError && (
              <div className="resume-generator-page-warning" role="alert">
                <strong>Download unavailable</strong>

                <span>{downloadError}</span>
              </div>
            )}

            {fitReport?.layoutMode === "two-page-healthy" && (
              <div className="resume-generator-fit-guidance" role="status">
                <strong>Your two-page resume uses the second page well.</strong>

                <span>
                  Page two is about {secondPagePercentage}% full, so the
                  two-page layout has a healthy amount of content.
                </span>
              </div>
            )}

            {fitReport?.layoutMode === "two-page-add-content" && (
              <div className="resume-generator-fit-guidance" role="status">
                <strong>Your second page has room to grow.</strong>

                <span>
                  It is about {secondPagePercentage}% full. If you have another
                  meaningful project, certification, leadership role, or
                  relevant section, consider adding it.
                </span>
              </div>
            )}

            {fitReport?.layoutMode === "two-page-light" && (
              <div className="resume-generator-fit-guidance" role="status">
                <strong>Your second page is fairly light.</strong>

                <span>
                  It is about {secondPagePercentage}% full. Consider hiding a
                  lower-priority experience or reducing bullet points if you
                  want to create a stronger one-page resume.
                </span>
              </div>
            )}

            {fitReport?.layoutMode === "two-page-sparse-required" && (
              <div className="resume-generator-fit-guidance" role="status">
                <strong>
                  PatchWork tried to tighten this sparse second page.
                </strong>

                <span>
                  Keeping at least three skill categories, one project, and
                  three bullets per experience still requires two pages.
                </span>
              </div>
            )}

            {removedContent && (
              <div className="resume-generator-adjustment" role="status">
                <strong>
                  {fitReport.autoFitReason === "overflow"
                    ? "PatchWork shortened this resume to stay within two pages."
                    : "PatchWork tightened this resume to improve page fit."}
                </strong>

                <p className="resume-generator-adjustment-copy">
                  Hidden from this generated resume:
                </p>

                <ul>
                  {fitReport.removedSkillCategories?.map((category) => (
                    <li key={`skill-${category}`}>
                      Skill category: {category}
                    </li>
                  ))}

                  {fitReport.removedProjectItems?.map((project, index) => (
                    <li key={`project-${project.heading}-${index}`}>
                      Project: {project.heading || "Untitled project"}
                    </li>
                  ))}

                  {fitReport.reducedExperienceBullets?.map(
                    (experienceItem, index) => (
                      <li key={`bullets-${experienceItem.heading}-${index}`}>
                        {experienceItem.removedCount}{" "}
                        {experienceItem.removedCount === 1
                          ? "bullet"
                          : "bullets"}{" "}
                        from {experienceItem.heading || "an experience"}
                      </li>
                    )
                  )}

                  {fitReport.hiddenExperiences?.map((experienceItem, index) => (
                    <li key={`experience-${experienceItem.heading}-${index}`}>
                      Experience:{" "}
                      {experienceItem.heading || "Untitled experience"}
                      {experienceItem.dates ? ` (${experienceItem.dates})` : ""}
                    </li>
                  ))}
                </ul>

                {fitReport.hiddenExperiences?.length > 0 && (
                  <p>
                    When an entire experience must be hidden to prevent a third
                    page, PatchWork starts with the oldest experience.
                  </p>
                )}

                <p>
                  Your Profile information was not deleted. These items are only
                  hidden from this generated resume.
                </p>
              </div>
            )}

            {fitReport && !fitReport.fits && (
              <div className="resume-generator-page-warning" role="alert">
                <strong>
                  This resume still cannot safely fit within two pages.
                </strong>

                <span>
                  PatchWork preserved the highest-priority resume content and
                  prevented a third generated page. Review the source content
                  before exporting.
                </span>
              </div>
            )}
          </section>
        )}

        {logoutError && (
          <div className="resume-generator-alert" role="alert">
            {logoutError}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default ResumeGenerator;
