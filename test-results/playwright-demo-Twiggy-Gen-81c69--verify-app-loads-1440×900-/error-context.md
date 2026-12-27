# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: playwright-demo.test.ts >> Twiggy Genie Live Demo >> desktop: launch browser and verify app loads (1440×900)
- Location: playwright-demo.test.ts:6:3

# Error details

```
Test timeout of 120000ms exceeded.
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - main [ref=e2]:
    - generic [ref=e3]:
      - link "Twiggy Genie home" [ref=e4] [cursor=pointer]:
        - /url: /dashboard
        - generic [ref=e8]:
          - strong [ref=e9]: Twiggy
          - generic [ref=e10]: Genie
      - generic [ref=e11]:
        - generic [ref=e12]: Your personal food concierge
        - heading "Great food starts with a conversation." [level=1] [ref=e13]
        - paragraph [ref=e14]: Discover trusted recommendations, keep your preferences safe and order through one calm, intelligent experience.
        - generic [ref=e15]:
          - generic [ref=e16]:
            - strong [ref=e17]: "1"
            - text: Conversation-first discovery
          - generic [ref=e18]:
            - strong [ref=e19]: "2"
            - text: Backend-verified safety
          - generic [ref=e20]:
            - strong [ref=e21]: "3"
            - text: Explicit checkout confirmation
    - generic [ref=e23]:
      - generic [ref=e24]: Welcome back
      - heading "Sign in to Genie" [level=2] [ref=e25]
      - paragraph [ref=e26]: Continue your conversations, cart and orders.
      - generic [ref=e27]:
        - generic [ref=e28]:
          - generic [ref=e29]: Email address
          - textbox "Email address" [required] [ref=e30]
        - generic [ref=e31]:
          - generic [ref=e32]: Password
          - textbox "Password" [required] [ref=e33]
        - button "Sign in" [ref=e34] [cursor=pointer]
      - paragraph [ref=e35]:
        - text: New to Twiggy Genie?
        - link "Create account" [ref=e36] [cursor=pointer]:
          - /url: /register
  - generic [ref=e39]:
    - generic [ref=e40]: Drag to move the badge to another corner. To move it with a keyboard, open Preferences and choose Position.
    - button "Open Next.js Dev Tools" [ref=e43]
  - alert [ref=e47]
```