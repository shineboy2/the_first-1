from enum import Enum

class RequestState(str, Enum):
    PENDING = "pending"
    RETRYING = "retrying"
    EXPORTING = "exporting"
    EXPORTED = "exported"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
