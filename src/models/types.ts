export type Env = Record<string, string | undefined>;
export type Message = {role:'system'|'user'|'assistant',content:string};
export type Mode = 'local'|'cloud';
export type Profile = 'fast'|'balanced'|'advanced';
export type Task = 'chat'|'translate'|'transcribe'|'speech';
export type Input = {mode:Mode, profile?:Profile, route?:string, messages?:Message[], text?:string, source?:string,target?:string, maxTokens:number, audio?:Blob};
export type Output = {text?:string, audio?:ArrayBuffer, mime?:string, model:string, usage?:unknown};
export type Provider = {id:string, mode:Mode, tasks:Task[], ready:()=>boolean, stream?:(input:Input)=>AsyncIterable<string>, run:(task:Task,input:Input)=>Promise<Output>};
export type Limit = (id:string, perMinute:number, perDay:number)=>Promise<boolean>;
export class Failure extends Error { status:number; retryable:boolean; constructor(status:number,message:string,retryable=false){super(message);this.status=status;this.retryable=retryable;} }
