import json
from pathlib import Path

EXERCISES = json.loads(Path(__file__).with_name("exercises.json").read_text("utf8"))


def study(action, data, row):
    topic = row["title"]
    exercise = EXERCISES[topic]
    extra = {
        "Beginner": "",
        "Intermediate": " Give an example and explain each step.",
        "Advanced": " Discuss a failure case and justify a design trade-off.",
    }[data["difficulty"]]
    if action == "interview":
        return f"[1] How would you explain **{topic}** to another developer?{extra}"
    if action == "practice":
        return f"[1] {exercise['task']}{extra}\n\nHINT: {exercise['hint']}"
    result = f"**Self-review** · Compare your submission with this reference. Local mode cannot grade answers.\n\n[1] {row['text']}"
    if action == "practice/review":
        language = {"git": "bash", "docker": "dockerfile"}.get(
            row["technology"], row["technology"]
        )
        result += f"\n\n```{language}\n{exercise['solution']}\n```"
    return result
