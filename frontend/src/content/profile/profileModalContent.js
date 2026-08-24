export const PROFILE_MODAL_CONTENT = {
  experience: {
    eyebrow: "Work experience",
    title: "Edit experience",

    fields: {
      heading: "Experience heading",
      bullets: "Bullet points",
    },

    actions: {
      addBullet: "Add bullet",
      removeBullet: "Remove",
      showOnResume: "Show on resume",
      hideFromResume: "Hide from resume",
      cancel: "Cancel",
      done: "Done",
      close: "Close experience editor",
    },

    messages: {
      emptyBullets: "No bullet points yet. Add one when you are ready.",
      saving: "Saving your changes...",
    },
  },

  contact: {
    eyebrow: "User's Contact",
    title: "Edit contact information",

    description: "Choose the contact details you want shown on your resume.",

    location: {
      label: "City and state",
      placeholder: "Atlanta, GA",

      helper: "City and state only. We'll format it as City, ST.",

      searching: "Searching…",
      suggestionType: "City",
    },

    fields: [
      {
        key: "email",
        label: "Email",
        placeholder: "you@example.com",
        type: "email",
      },
      {
        key: "phone",
        label: "Phone",
        placeholder: "(555) 123-4567",
        type: "tel",
      },
      {
        key: "linkedin",
        label: "LinkedIn",
        placeholder: "linkedin.com/in/username",
        type: "text",
      },
      {
        key: "github",
        label: "GitHub",
        placeholder: "github.com/username",
        type: "text",
      },
      {
        key: "website",
        label: "Website",
        placeholder: "yourwebsite.com",
        type: "text",
      },
      {
        key: "portfolio",
        label: "Portfolio",
        placeholder: "portfolio.example.com",
        type: "text",
      },
    ],

    other: {
      label: "Other contact information",

      helper:
        'Add up to two short resume details, such as "U.S. Citizen" or "Clearance eligible". Press Enter or type a comma to start the next detail.',

      placeholder: "U.S. Citizen\nClearance eligible",
    },

    actions: {
      close: "Close contact editor",
      cancel: "Cancel",
      save: "Save contact",
    },

    messages: {
      saving: "Saving your contact information...",
    },
  },
};
