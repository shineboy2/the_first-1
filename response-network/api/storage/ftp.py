"""FTP storage handler module."""
import os
from typing import Any, Dict, Optional
from pathlib import Path
import ftplib
import tempfile

from .base import StorageHandler

class FTPStorageHandler(StorageHandler):
    """Handler for FTP storage."""
    
    def __init__(self, settings: Dict[str, Any]):
        """Initialize FTP storage handler with settings."""
        super().__init__(settings)
        self.host = settings["host"]
        self.port = settings.get("port") or 21  # Handle None values
        self.username = settings.get("username", "anonymous")
        self.password = settings.get("password", "")
        self.base_path = settings.get("base_path", "/")
        self.use_tls = settings.get("use_tls", False)
    
    def _get_connection(self) -> ftplib.FTP:
        """Get FTP connection."""
        if self.use_tls:
            ftp = ftplib.FTP_TLS()
        else:
            ftp = ftplib.FTP()
            
        ftp.connect(self.host, self.port)
        ftp.login(self.username, self.password)
        
        if self.use_tls:
            ftp.prot_p()  # Switch to secure data connection
            
        return ftp
    
    async def test_connection(self) -> bool:
        """Test FTP connection and write access."""
        try:
            with self._get_connection() as ftp:
                # Try to create and remove a test directory
                test_dir = f"{self.base_path}/.test_write"
                try:
                    ftp.mkd(test_dir)
                    ftp.rmd(test_dir)
                except ftplib.error_perm:
                    pass  # Directory might already exist or we might not have permission
                return True
        except (ftplib.error_perm, ftplib.error_proto, OSError):
            return False
    
    async def upload_file(self, local_path: str, remote_path: str) -> bool:
        """Upload file to FTP server."""
        try:
            with self._get_connection() as ftp:
                # Create remote directories if needed
                current_dir = self.base_path.rstrip('/')
                for part in Path(remote_path).parent.parts:
                    current_dir = f"{current_dir}/{part}"
                    try:
                        ftp.mkd(current_dir)
                    except ftplib.error_perm:
                        pass  # Directory might already exist
                
                # Upload file
                target_file_path = f"{self.base_path.rstrip('/')}/{remote_path.lstrip('/')}"
                with open(local_path, 'rb') as f:
                    ftp.storbinary(f'STOR {target_file_path}', f)
                return True
        except (ftplib.error_perm, ftplib.error_proto, OSError):
            return False
    
    async def download_file(self, remote_path: str, local_path: str) -> bool:
        """Download file from FTP server."""
        try:
            with self._get_connection() as ftp:
                # Create local directories if needed
                os.makedirs(Path(local_path).parent, exist_ok=True)
                
                # Download file
                target_file_path = f"{self.base_path.rstrip('/')}/{remote_path.lstrip('/')}"
                with open(local_path, 'wb') as f:
                    ftp.retrbinary(f'RETR {target_file_path}', f.write)
                return True
        except (ftplib.error_perm, ftplib.error_proto, OSError):
            return False
    
    async def list_files(self, path: str) -> list[str]:
        """List files in FTP path."""
        # Let connection errors (OSError, etc.) bubble up so the caller knows FTP is down
        with self._get_connection() as ftp:
            files = []
            
            # Normalize target path to avoid double slashes like //incoming
            target_path = f"{self.base_path.rstrip('/')}/{path.lstrip('/')}".rstrip('/')
            if not target_path:
                target_path = "/"
                
            mlsd_supported = True
            try:
                def _list_recursive(current_path: str, current_target: str):
                    try:
                        for name, facts in ftp.mlsd(current_target):
                            if name in ('.', '..'):
                                continue
                            full_path = f"{current_path}/{name}" if current_path else name
                            if facts.get('type') == 'file':
                                files.append(full_path)
                            elif facts.get('type') == 'dir':
                                new_target = f"{current_target.rstrip('/')}/{name}"
                                _list_recursive(full_path, new_target)
                    except ftplib.error_perm as e:
                        # If MLSD is not supported, it might return 500 Unknown command
                        if "500" in str(e):
                            nonlocal mlsd_supported
                            mlsd_supported = False
                        pass  # Directory might not exist
                
                _list_recursive(path, target_path)
            except Exception:
                mlsd_supported = False
                
            # If MLSD is not supported, fallback to NLST
            if not mlsd_supported:
                try:
                    # Try to change directory first to avoid issues with some servers
                    ftp.cwd(target_path)
                    names = ftp.nlst()
                    for name in names:
                        if name in ('.', '..'):
                            continue
                        basename = os.path.basename(name)
                        full_path = f"{path}/{basename}" if path else basename
                        files.append(full_path)
                except Exception:
                    pass
                    
            return files
    
    async def delete_file(self, path: str) -> bool:
        """Delete file from FTP server."""
        try:
            with self._get_connection() as ftp:
                target_file_path = f"{self.base_path.rstrip('/')}/{path.lstrip('/')}"
                ftp.delete(target_file_path)
                return True
        except (ftplib.error_perm, ftplib.error_proto, OSError):
            return False