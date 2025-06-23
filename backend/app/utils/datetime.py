# utils/datetime.py

from datetime import date, datetime

def clean_dates(obj):
    if isinstance(obj, (date, datetime)):
        return obj.isoformat()
    elif isinstance(obj, list):
        return [clean_dates(item) for item in obj]
    elif isinstance(obj, dict):
        return {key: clean_dates(value) for key, value in obj.items()}
    return obj
