"""Optional AI features: NOT enabled at launch (architecture placeholder).

Rules any future implementation in this module must follow:
* explicit per-request user consent (CV text is never sent to a third party otherwise)
* never invent experience or qualifications; output is a suggestion the user must review and accept
* provider and API key only from environment variables, never exposed to the browser
* per-user credits and a global monthly spending limit; the $1.99 lifetime plan does NOT include unlimited AI
"""
from dataclasses import dataclass


@dataclass
class AiRequest:
    user_id: int
    task: str        # improve_summary | rewrite_experience | translate | cover_letter | grammar | job_tips
    text: str
    consent: bool    # must be True: set only when the user ticked the consent box for this request
    language: str = "en"


class AiDisabled(Exception):
    pass


def run(req: AiRequest) -> str:
    raise AiDisabled("AI features are not enabled in this version of NexCV")
