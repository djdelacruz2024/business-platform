# Product Specification

What the product is and who it is for. For how it is built, see [ARCHITECTURE.md](ARCHITECTURE.md). For build order, see [ROADMAP.md](ROADMAP.md).

> **Status:** This describes the intended product. So far, owners can sign up, sign in and describe their business: its name, type, description, phone, contact email and address. Everything else here is still to be built, and the details of each capability are still to be designed. For progress, see [ROADMAP.md](ROADMAP.md).

## Vision

Give small business owners one place to get online and run their day-to-day operations. An owner generates and publishes a professional website without technical skill, manages appointments and customers in the same product, and over time hands routine work to an AI agent that acts on their behalf.

## Intended audience

- **Primary users:** owners of small businesses, especially appointment-based ones such as salons, consultants, trades and studios. They have limited time and little technical knowledge, and they may not have a website yet.
- **Secondary users:** the business's customers. They visit the public website and book appointments. They don't need an account on the platform unless a later design calls for one.

## Core capabilities

| Capability | Description | Phase |
|---|---|---|
| AI website generation | Generate a business website from information the owner provides | Early |
| Website editing and publishing | Owner reviews, edits and publishes the site | Early |
| Business dashboard | Private area where the owner manages their business | Early |
| Appointments and booking | Customers book through the public site; owner manages the calendar | Early |
| Customer management | Record of customers and their booking history | Early |
| AI agent | Agent that performs day-to-day tasks for the owner | Later |
| Payments | Online payments through Stripe | Later |

"Early" and "Later" show intent only. The actual order is in [ROADMAP.md](ROADMAP.md).

## Website generation workflow

This is the intended high-level flow. Each step's inputs, screens and rules are still to be designed.

1. **Sign up.** The owner creates an account.
2. **Describe the business.** The owner gives basic information, such as name, type of business, services, location, hours and contact details.
3. **Generate.** The platform uses AI models to produce a draft website from that information.
4. **Review and edit.** The owner previews the draft and changes content before anything is public.
5. **Publish.** The owner explicitly publishes, and the site becomes publicly reachable.
6. **Maintain.** The owner can edit and republish later from the dashboard.

The owner always decides whether something gets published. Generated content is never made public without that explicit step.

Still to be decided: how public sites are addressed (subdomains, custom domains or both), what templates or themes exist, and how much of the page structure the owner can edit.

## Booking models

Each business chooses how incoming bookings are handled. The two models are:

| Model | What happens when a customer books | Suited to |
|---|---|---|
| **Automatic confirmation** | The booking is confirmed immediately if the slot is available, and the customer is told it is confirmed. | Businesses with fixed, predictable services |
| **Approval required** | The booking is recorded as a *request*. The owner approves or declines it, and the customer is told the outcome. | Businesses that need to vet jobs, check scope or control their schedule |

Still to be decided: whether the setting applies to the whole business or to each service, how availability and working hours are defined, how long a request can stay pending, how cancellations and rescheduling work, and how customers are notified (email, SMS or both).

## Long-term AI agent vision

Later, owners can hand routine operational work to an AI agent. Possible examples are answering customer enquiries, handling booking requests within rules the owner sets, sending reminders and follow-ups, and keeping website content up to date.

Principles that apply from the start:

- **The owner stays in control.** The agent acts within permissions the owner grants, and actions with consequences (publishing, confirming, cancelling, payments) need approval unless the owner has delegated them.
- **Actions are visible.** What the agent did, and why, is recorded where the owner can review it.
- **One business only.** The agent only ever sees and acts on the business it works for.

The agent's specific tasks, permission model and interface are not designed yet.

## Out of scope for now

- Payments and invoicing (Stripe is planned for a later phase)
- Native mobile apps
- Multiple staff accounts per business (not yet decided)
