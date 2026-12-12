// Offscreen CGL adapter for this one Liquid Glass lens. No WindowServer or UI.
#define GL_SILENCE_DEPRECATION
#include <OpenGL/OpenGL.h>
#include <OpenGL/gl3.h>
#include <node_api.h>
#include <vector>
#include <string>
#include <algorithm>
#include <cstring>

struct State {
  CGLContextObj gl = nullptr;
  GLuint prog=0, vao=0, vbo=0, back=0, blank=0, fbo=0, out=0;
  int w=0,h=0;
  std::vector<unsigned char> flipped;
  ~State(){ if(gl) CGLDestroyContext(gl); }
};
struct Scope {
  CGLContextObj old;
  Scope(CGLContextObj ctx): old(CGLGetCurrentContext()){CGLSetCurrentContext(ctx);}
  ~Scope(){CGLSetCurrentContext(old);}
};
static napi_value error(napi_env env, const char* text){ napi_throw_error(env, nullptr, text); return nullptr; }
static std::string str(napi_env env,napi_value value) {
  size_t len = 0; napi_get_value_string_utf8(env,value,nullptr,0,&len);
  std::string s(len+1,0); napi_get_value_string_utf8(env,value,s.data(),len+1,&len); s.resize(len); return s;
}
static napi_value setup(napi_env env, napi_callback_info info) {
  size_t argc=2; napi_value args[2]; void* data=nullptr;
  napi_get_cb_info(env,info,&argc,args,nullptr,&data);
  State& s=*(State*)data;
  if(argc!=2)return error(env,"Expected vertex and fragment shader sources");
  if(s.gl)return error(env,"Already initialised");
  CGLPixelFormatAttribute attrs[]={kCGLPFAOpenGLProfile,(CGLPixelFormatAttribute)kCGLOGLPVersion_3_2_Core,kCGLPFAAllowOfflineRenderers,(CGLPixelFormatAttribute)0};
  CGLPixelFormatObj pf=nullptr; GLint n=0;
  CGLError e=CGLChoosePixelFormat(attrs,&pf,&n);
  if(e||!pf)return error(env,"CGL offline pixel format unavailable");
  e=CGLCreateContext(pf,nullptr,&s.gl); CGLDestroyPixelFormat(pf);
  if(e||!s.gl)return error(env,"CGL offline context unavailable");
  Scope scope(s.gl);
  s.prog=glCreateProgram();
  for (int i=0;i<2;i++){
    auto text=str(env,args[i]);const char *src=text.c_str();
    GLuint sh=glCreateShader(i?GL_FRAGMENT_SHADER:GL_VERTEX_SHADER); glShaderSource(sh,1,&src,nullptr);glCompileShader(sh);
    GLint ok=0;glGetShaderiv(sh,GL_COMPILE_STATUS,&ok);
    if(!ok){char buf[8192]={};glGetShaderInfoLog(sh,sizeof(buf),nullptr,buf);return error(env,buf);}
    glAttachShader(s.prog,sh);glDeleteShader(sh);
  }
  glBindAttribLocation(s.prog,0,"a");glBindFragDataLocation(s.prog,0,"outColor");
  glLinkProgram(s.prog);
  GLint ok=0;glGetProgramiv(s.prog, GL_LINK_STATUS, &ok);
  if(!ok){char buf[8192]={};glGetProgramInfoLog(s.prog,sizeof(buf),nullptr,buf);return error(env,buf);}
  glUseProgram(s.prog);
  float vertices[]={-1,-1,3,-1,-1,3};
  glGenVertexArrays(1,&s.vao);glBindVertexArray(s.vao);glGenBuffers(1,&s.vbo);
  glBindBuffer(GL_ARRAY_BUFFER,s.vbo);glBufferData(GL_ARRAY_BUFFER,sizeof(vertices),vertices,GL_STATIC_DRAW);
  glEnableVertexAttribArray(0);glVertexAttribPointer(0,2,GL_FLOAT,GL_FALSE,0,nullptr);
  const char* uniforms[]={"uBack","uFront","uAround","uFrostPic"};
  for(int i=0;i<4;i++)glUniform1i(glGetUniformLocation(s.prog,uniforms[i]),i?1:0);
  glGenTextures(1,&s.blank);glActiveTexture(GL_TEXTURE1);glBindTexture(GL_TEXTURE_2D,s.blank);
  uint32_t zero=0;glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,1,1,0,GL_RGBA,GL_UNSIGNED_BYTE,&zero);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
  glGenTextures(1,&s.back);glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,s.back);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
  glGenFramebuffers(1,&s.fbo);glBindFramebuffer(GL_FRAMEBUFFER,s.fbo);glGenRenderbuffers(1,&s.out);glBindRenderbuffer(GL_RENDERBUFFER,s.out);
  glDisable(GL_DITHER);
  if(glGetError()!=GL_NO_ERROR)return error(env,"CGL shader setup error");
  napi_value value;napi_create_string_utf8(env,(const char*)glGetString(GL_RENDERER),NAPI_AUTO_LENGTH,&value);return value;
}
static float number(napi_env env,napi_value v){double d=0; napi_get_value_double(env,v,&d); return (float)d;}
static napi_value render(napi_env env, napi_callback_info info) {
  size_t argc=4; napi_value args[4];void* data=nullptr;
  napi_get_cb_info(env,info,&argc,args,nullptr,&data);
  State& s=*(State*)data;
  if(!s.gl||argc!=4)return error(env,"Expected a pixel buffer, width, height and uniforms");
  int w=number(env,args[1]),h=number(env,args[2]); void* px=nullptr; size_t length=0; napi_typedarray_type type;
  if (napi_get_typedarray_info(env,args[0],&type,&length,&px,nullptr,nullptr)!=napi_ok||!px||
      (type!=napi_uint8_array&&type!=napi_uint8_clamped_array)||w<1||w>8192||h<1||h>8192||length!=4UL*w*h)
    return error(env,"Invalid RGBA buffer");
  auto pixels=(unsigned char*)px;
  Scope scope(s.gl);
  if(s.w!=w||s.h!=h){
    s.w=w;s.h=h;s.flipped.resize(length);
    glRenderbufferStorage(GL_RENDERBUFFER,GL_RGBA8,w,h);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_RENDERBUFFER,s.out);
    if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)return error(env,"Invalid CGL target");
    glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,nullptr);
    glViewport(0,0,w,h);
  }
  for(int y=0;y<h;y++)memcpy(s.flipped.data()+4*w*(h-y-1),pixels+4*w*y,4*w);
  for(size_t i=0;i<length;i+=4)if(s.flipped[i+3]!=255)for(int j=0;j<3;j++)s.flipped[i+j]=(s.flipped[i+j]*s.flipped[i+3]+127)/255;
  glTexSubImage2D(GL_TEXTURE_2D,0,0,0,w,h,GL_RGBA,GL_UNSIGNED_BYTE,s.flipped.data());
  glGenerateMipmap(GL_TEXTURE_2D);
  napi_value keys;uint32_t count=0;
  if(napi_get_property_names(env,args[3],&keys)!=napi_ok)return error(env,"Expected uniforms object");
  napi_get_array_length(env,keys,&count);
  for(uint32_t i=0;i<count;i++){
    napi_value name,v;
    napi_get_element(env,keys,i,&name);
    GLint loc=glGetUniformLocation(s.prog,str(env,name).c_str());if(loc<0) continue;
    napi_get_property(env,args[3],name,&v);
    bool arr=false;napi_is_array(env,v,&arr);
    if(!arr){glUniform1f(loc,number(env,v));continue;}
    uint32_t size=0; napi_get_array_length(env,v,&size);
    if(size<1||size>4)return error(env,"Invalid uniform dimension");
    float a[4];
    for(uint32_t j=0;j<size;j++){napi_value item; napi_get_element(env,v,j,&item);a[j]=number(env,item);}
    switch(size){case 1:glUniform1fv(loc,1,a);break;case 2:glUniform2fv(loc,1,a);break;case 3:glUniform3fv(loc,1,a);break;case 4:glUniform4fv(loc,1,a);break;}
  }
  glDrawArrays(GL_TRIANGLES,0,3);
  glReadPixels(0,0,w,h,GL_RGBA,GL_UNSIGNED_BYTE,s.flipped.data());
  if(glGetError()!=GL_NO_ERROR)return error(env,"Error in offscreen CGL draw");
  for(int y=0;y<h;y++)memcpy(pixels+4*w*y,s.flipped.data()+4*w*(h-y-1),4*w);
  for(size_t i=0;i<length;i+=4){
    int a=pixels[i+3];
    if(a!=0&&a!=255)for(int j=0;j<3;j++)pixels[i+j]=std::min(255,(pixels[i+j]*255+a/2)/a);
  }
  return args[0];
}
static napi_value init(napi_env env,napi_value exports){
  State* s = new State();
  napi_add_env_cleanup_hook(env,[](void* data){delete (State*)data;},s);
  napi_value r;
  napi_create_function(env,"setup",NAPI_AUTO_LENGTH,setup,s,&r);napi_set_named_property(env,exports,"setup",r);
  napi_create_function(env,"render",NAPI_AUTO_LENGTH,render,s,&r);napi_set_named_property(env,exports,"render",r);
  return exports;
}
NAPI_MODULE(lens,init)
