/* Portable MERIDIAN APEX launcher. Only the fixed --demo argument is forwarded. */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <wchar.h>

#define CAP 32768
static wchar_t path[CAP], command[CAP], dir[CAP], message[768];

static int fail(DWORD code){
    swprintf(message,768,L"无法启动 MERIDIAN APEX（Windows %lu）。\n请先将压缩包完整解压到本地文件夹，并保留 runtime 文件夹及其中的 MERIDIAN.exe。\n\nExtract the entire ZIP before launching. Keep the runtime folder and its MERIDIAN.exe together.",(unsigned long)code);
    MessageBoxW(NULL,message,L"MERIDIAN   /   APEX",MB_OK|MB_ICONERROR);
    return 1;
}

int WINAPI WinMain(HINSTANCE instance,HINSTANCE previous,LPSTR raw,int show){
    (void)instance; (void)previous; (void)raw; (void)show;
    DWORD len=GetModuleFileNameW(NULL,dir,CAP);
    if(len==0) return fail(GetLastError());
    if(len>=CAP-64) return fail(ERROR_FILENAME_EXCED_RANGE);
    wchar_t *slash=wcsrchr(dir,L'\\');
    if(!slash) return fail(ERROR_BAD_PATHNAME);
    slash[1]=0;
    wcscpy(path,dir);
    wcscat(path,L"runtime\\MERIDIAN.exe");
    wcscpy(command,L"\""); wcscat(command,path); wcscat(command,L"\"");
    int argc=0;
    LPWSTR *argv=CommandLineToArgvW(GetCommandLineW(),&argc);
    if(argv){
        for(int i=1;i<argc;i++){
            if(!wcscmp(argv[i],L"--demo")){
                wcscat(command,L" --demo");
                break;
            }
        }
        LocalFree(argv);
    }
    STARTUPINFOW si={0}; PROCESS_INFORMATION pi={0}; si.cb=sizeof(si);
    if(!CreateProcessW(path,command,NULL,NULL,FALSE,0,NULL,dir,&si,&pi)) return fail(GetLastError());
    CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
    return 0;
}
