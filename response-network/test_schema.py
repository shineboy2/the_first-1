import sys
sys.path.append("/home/docker/my-distributed-app/the_first-1/response-network/api")
from schemas.file_request_config import TestParseRequest
from pydantic import ValidationError

data = {
    "sample_json": {
        "api_name": "763gfg",
        "response": {
            "success": True,
            "data": []
        }
    },
    "parser_config": {
        "data_root": "response.data",
        "error_detection": {
            "enabled": True,
            "error_indicator_path": "response.success",
            "error_values": [False, "false"]
        },
        "post_processing": {
            "include_unmapped": True
        }
    }
}

try:
    TestParseRequest(**data)
    print("SUCCESS")
except ValidationError as e:
    print(e.json())
