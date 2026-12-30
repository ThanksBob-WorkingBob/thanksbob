import CoreGraphics
import Foundation
import ImageIO
import Metal

/// Ce que Bob fait à un instant donné. Mêmes réglages que le programme de docs/js/bob.js.
struct Pose {
    /// Temps, éclat de l'étoile, ouverture des yeux, salut.
    var a = SIMD4<Float>(0, 0, 1, 0)
    /// Élan, rire, bras qui montre, joie.
    var c = SIMD4<Float>.zero
    /// Visages : endormi, surpris, clin d'œil, pensif.
    var v = SIMD4<Float>.zero
    /// Doigt (x de -1 à 1, y de 0 à 1), hauteur du saut.
    var d = SIMD4<Float>(0, 0.6, 0, 0)
    /// Guerrier (0 ou 1), ampleur des petits mouvements : 0, il se fige.
    var k = SIMD4<Float>(0, 1, 0, 0)
}

/// Le Bob de Thanks Bob, ou le guerrier de Working Bob.
enum Tenue: String { case bob, guerrier }

/// Dessine Bob avec la puce graphique, à partir des images faites dans Blender (dossier bob3d).
@MainActor
final class Peintre {
    static let commun = Peintre()
    let puce: MTLDevice
    private let file: MTLCommandQueue
    private let etapes: MTLRenderPipelineState
    private let film: MTLRenderPipelineState
    /// Les images de chaque tenue, lues la première fois qu'on la voit.
    private var images: [Tenue: [MTLTexture]] = [:]

    private init?() {
        guard let puce = MTLCreateSystemDefaultDevice(), let file = puce.makeCommandQueue() else { return nil }
        self.puce = puce
        self.file = file
        do {
            // Traduit au lancement : pas besoin du module Metal, à télécharger à part dans Xcode.
            let l = try puce.makeLibrary(source: Self.programme, options: nil), p = MTLRenderPipelineDescriptor()
            p.vertexFunction = l.makeFunction(name: "coin")
            p.fragmentFunction = l.makeFunction(name: "bob")
            p.colorAttachments[0].pixelFormat = .bgra8Unorm
            etapes = try puce.makeRenderPipelineState(descriptor: p)
            p.fragmentFunction = l.makeFunction(name: "scene")
            film = try puce.makeRenderPipelineState(descriptor: p)
        } catch { print("Bob : \(error)"); return nil }
        guard habiller(.bob) != nil else { return nil }
    }

    private func habiller(_ t: Tenue) -> [MTLTexture]? {
        if let l = images[t] { return l }
        var l: [MTLTexture] = []
        for n in ["corps", "pieces", "visages"] + (t == .guerrier ? ["sabre"] : []) {
            guard let x = charger("\(t.rawValue)-\(n)") else { print("Bob : image \(t.rawValue)-\(n) illisible"); return nil }
            l.append(x)
        }
        if l.count < 4 { l.append(l[0]) } // pas de sabre : la place est prise, le dessin ne la lit pas
        images[t] = l
        return l
    }

    private func charger(_ nom: String) -> MTLTexture? {
        guard let u = Bundle.main.url(forResource: nom, withExtension: "webp"), let s = CGImageSourceCreateWithURL(u as CFURL, nil), let i = CGImageSourceCreateImageAtIndex(s, 0, nil),
              let g = CGContext(data: nil, width: i.width, height: i.height, bitsPerComponent: 8, bytesPerRow: i.width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        g.draw(i, in: CGRect(x: 0, y: 0, width: i.width, height: i.height))
        let f = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: i.width, height: i.height, mipmapped: true)
        guard let d = g.data, let t = puce.makeTexture(descriptor: f), let c = file.makeCommandBuffer(), let b = c.makeBlitCommandEncoder() else { return nil }
        t.replace(region: MTLRegionMake2D(0, 0, i.width, i.height), mipmapLevel: 0, withBytes: d, bytesPerRow: i.width * 4)
        b.generateMipmaps(for: t) // net en petit
        b.endEncoding()
        c.commit()
        return t
    }

    func peindre(_ pose: Pose, _ passe: MTLRenderPassDescriptor, montrer: MTLDrawable? = nil, attendre: Bool = false) {
        var p = pose
        guard let l = habiller(pose.k.x > 0.5 ? .guerrier : .bob) ?? images[.bob], let c = file.makeCommandBuffer(), let e = c.makeRenderCommandEncoder(descriptor: passe) else { return }
        e.setRenderPipelineState(etapes)
        e.setFragmentBytes(&p, length: MemoryLayout<Pose>.stride, index: 0)
        for (n, t) in l.enumerated() { e.setFragmentTexture(t, index: n) }
        e.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        e.endEncoding()
        if let montrer { c.present(montrer) }
        c.commit()
        if attendre { c.waitUntilCompleted() }
    }

    /// Rien à dessiner : la vue devient transparente.
    func effacer(_ passe: MTLRenderPassDescriptor, montrer: MTLDrawable) {
        guard let c = file.makeCommandBuffer(), let e = c.makeRenderCommandEncoder(descriptor: passe) else { return }
        e.endEncoding(); c.present(montrer); c.commit()
    }

    /// Une image du combat : les couleurs en haut, la transparence en bas. d : combien il a rengainé. a : combien la scène se voit.
    func filmer(_ scene: MTLTexture, _ range: MTLTexture?, d: Double, a: Double, _ passe: MTLRenderPassDescriptor, montrer: MTLDrawable? = nil, garder: [Any] = [], attendre: Bool = false) {
        guard let c = file.makeCommandBuffer(), let e = c.makeRenderCommandEncoder(descriptor: passe) else { return }
        var r = SIMD4(Float(range == nil ? 0 : d), Float(a), Palette.t.clair ? 0 : 1, 0)
        e.setRenderPipelineState(film)
        e.setFragmentBytes(&r, length: MemoryLayout<SIMD4<Float>>.stride, index: 0)
        e.setFragmentTexture(scene, index: 0)
        e.setFragmentTexture(range ?? scene, index: 1)
        e.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        e.endEncoding()
        if let montrer { c.present(montrer) }
        nonisolated(unsafe) let g = garder
        c.addCompletedHandler { _ in _ = g } // l'image du film reste en mémoire tant que la puce la lit
        c.commit()
        if attendre { c.waitUntilCompleted() }
    }

    /// Une image fixe, pour l'essai automatique.
    func photo(_ pose: Pose, cote: Int) -> CGImage? {
        let f = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .bgra8Unorm, width: cote, height: cote, mipmapped: false)
        f.usage = .renderTarget
        f.storageMode = .shared
        guard let t = puce.makeTexture(descriptor: f) else { return nil }
        let p = MTLRenderPassDescriptor()
        p.colorAttachments[0].texture = t
        p.colorAttachments[0].loadAction = .clear
        p.colorAttachments[0].storeAction = .store
        p.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
        peindre(pose, p, attendre: true)
        guard let g = CGContext(data: nil, width: cote, height: cote, bitsPerComponent: 8, bytesPerRow: cote * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue), let d = g.data else { return nil }
        t.getBytes(d, bytesPerRow: cote * 4, from: MTLRegionMake2D(0, 0, cote, cote), mipmapLevel: 0)
        return g.makeImage()
    }

    /// Le même dessin que FS dans docs/js/bob.js : changer l'un, c'est changer l'autre. Ici, les couleurs sont déjà multipliées par l'opacité.
    private static let programme = """
    #include <metal_stdlib>
    using namespace metal;
    struct Coin{float4 place[[position]];float2 p;};
    struct Pose{float4 a,c,v,d,k;};
    constexpr sampler S(filter::linear,mip_filter::linear,address::clamp_to_edge);
    vertex Coin coin(uint i[[vertex_id]]){float2 a=float2(i==1?3.:-1.,i==2?3.:-1.);return {float4(a,0.,1.),float2(a.x*.5+.5,.5-a.y*.5)};}
    /// brightness(1.5) saturate(.9), comme docs/terminal.css
    static float3 eclat(float3 c){c*=1.5;return mix(float3(dot(c,float3(.213,.715,.072))),c,.9);}
    static float doux(float a,float b,float x){x=saturate((x-a)/(b-a));return x*x*(3.-2.*x);}
    static float2x2 r(float x){float c=cos(x),d=sin(x);return float2x2(float2(c,-d),float2(d,c));}
    static float2 plier(float2 u,float2 c,float x,float w){return mix(u,c+r(x)*(u-c),w);}
    static float2 oeil(float2 u,float2 c,float f){float2 d=(u-c)/float2(.042,.047);float w=1.-doux(.75,1.35,length(d));u.y=mix(u.y,c.y+(u.y-c.y)/max(f,.09),w);return u;}
    static float4 piece(texture2d<float> n,float2 u,float2 o,float i){float2 d=(u-o)/.32;float g=mix(.06,.004,i);float2 b=step(float2(g),d)*step(d,float2(1.-g));return n.sample(S,float2((clamp(d.x,.004,.996)+i)/2.,d.y))*b.x*b.y;}
    static float4 bras(texture2d<float> n,float2 u,float x,float i){float2 v=float2(.7318,.5573);return piece(n,v+r(x)*(u-v)/(1.+.12*i),float2(.60,.37),0.);}
    static float4 mine(texture2d<float> q,float2 u,float2 k){float2 d=clamp((u-float2(.335,.30))/.32,.004,.996);return q.sample(S,(d+k)/2.);}
    static float4 corps(texture2d<float> s,float2 u){float2 d=(u-float2(0.,-.05))/1.05;float2 k=step(float2(0.),d)*step(d,float2(1.));return s.sample(S,d)*k.x*k.y;}
    fragment float4 bob(Coin in[[stage_in]],constant Pose &P[[buffer(0)]],texture2d<float> s[[texture(0)]],texture2d<float> n[[texture(1)]],texture2d<float> Q[[texture(2)]],texture2d<float> W[[texture(3)]]){
     float t=P.a.x,e=P.a.y,b=P.a.z,v=P.a.w,m=P.c.x,j=P.c.y,i=P.c.z,J=P.c.w,H=P.d.z;float4 V=P.v;float2 z=P.d.xy;float K=P.k.x,A=P.k.y;
     float2 u=(in.p-float2(.5,.965))/.86+float2(.5,.955);
     u.y+=max(H,0.f);
     u=float2(.46+(u.x-.46)*(1.+H*.5),.95+(u.y-.95)*(1.-H*.5));
     float h=saturate(.95-u.y);
     float q=A*(sin(t*1.9)*.012*(1.-V.x)+sin(t*1.1)*.022*V.x);
     u=float2(.46+(u.x-.46)*(1.+q),.95+(u.y-.95)*(1.-q));
     float s1=sin(t*27.),s2=sin(t*13.5+.6);
     u=float2(.46+(u.x-.46)*(1.-j*s1*.018),.95+(u.y-.95)*(1.+j*(.02+s1*.022)));
     u.x-=j*(h*s2*.035+sin(h*9.-t*22.)*.007*h);
     u.x-=j*h*h*z.x*.07;
     float2 a=u-float2(z.x*.5+.5,z.y);
     u-=j*a*exp(-dot(a,a)*70.)*(.16+.12*s1);
     u.x-=h*h*((A*sin(t*1.15)*.022+m*sin(t*2.3)*.02)*(1.-V.x)-V.x*.055);
     float2 us=u;
     float k=doux(.33,.04,u.y+.18*(.62-u.x));
     u=plier(u,float2(.58,.27),(A*sin(t*1.7-h*2.)*.10+m*sin(t*3.1)*.05+j*sin(t*21.-h*4.)*.09)*k,k);
     float o=doux(.115,.03,distance(u,float2(.262,.31)));
     u=plier(u,float2(.255,.40),A*sin(t*2.1+1.)*.12*o,o);
     u=oeil(u,float2(.385,.481),b);u=oeil(u,float2(.606,.423),b);
     float4 c=corps(s,u);
     float2 ds=abs(u-float2(.495,.46))/float2(.155,.15);float vi=doux(1.,.9,max(ds.x,ds.y));
     c=mix(c,piece(n,u,float2(.335,.30),1.),doux(.1,.8,j)*vi);
     c=mix(c,mine(Q,u,float2(0.,0.)),V.x*vi);
     c=mix(c,mine(Q,u,float2(1.,0.)),V.y*vi);
     c=mix(c,mine(Q,u,float2(0.,1.)),V.z*vi);
     c=mix(c,mine(Q,u,float2(1.,1.)),V.w*vi);
     float tape=max(sin(t*7.),0.f)*doux(-.2,.3,sin(t*1.75));
     float x=A*sin(t*1.4)*.05+v*(1.-j)*(1.-i)*sin(t*8.)*.26+j*sin(t*24.)*.20+i*(1.75+.28*tape)+V.x*1.3-V.y*.30+J*(sin(t*13.)*.24-.16);
     float4 b1=bras(n,u,x,i);
     float om=bras(n,u+float2(.013,.0),x,i).a+bras(n,u-float2(.005,.013),x,i).a+bras(n,u+float2(.007,-.010),x,i).a+bras(n,u+float2(.006,.010),x,i).a;
     c.rgb*=1.-.075*om;
     c=b1+c*(1.-b1.a);
     if(K>.5)c+=W.sample(S,(us-float2(0.,-.05))/1.05)*(1.-c.a);
     float2 j1=u-float2(.355,.529),j2=u-float2(.652,.457);
     c.rgb=mix(c.rgb,float3(.72,.82,1.)*c.a,j*.3*(exp(-dot(j1,j1)*700.)+exp(-dot(j2,j2)*700.)));
     float2 d=u-float2(.5355,.623);float l=length(d);
     float et=mix(doux(.52,.72,c.r),doux(.62,.80,c.b),K)*doux(.085,.070,l);
     float f=e*(.62+.38*sin(t*3.4));
     float ray=exp(-abs(d.x)*120.)*exp(-abs(d.y)*15.)+exp(-abs(d.y)*120.)*exp(-abs(d.x)*15.);
     float halo=saturate(exp(-l*l*170.)*.55+exp(-l*l*32.)*.26+ray*.5);
     c.rgb=mix(c.rgb,mix(float3(1.,.86,.46),float3(.36,.52,1.),K)*c.a,halo*f*(1.-et));
     c.rgb=mix(c.rgb,mix(float3(1.,.985,.86),float3(.86,.92,1.),K)*c.a*(.9+.1*c.r),et*f*.85);
     if(P.k.z>.5)c.rgb=eclat(c.rgb);
     return float4(min(c.rgb,float3(c.a)),c.a);
    }
    static float4 lire(texture2d<float> x,float2 p){float2 u=float2(p.x,clamp(p.y,.002,.998)*.5);float a=x.sample(S,u+float2(0.,.5)).g;a=doux(.008,.03,a)*a;return float4(min(x.sample(S,u).rgb,float3(a)),a);}
    fragment float4 scene(Coin in[[stage_in]],constant float4 &R[[buffer(0)]],texture2d<float> f[[texture(0)]],texture2d<float> r[[texture(1)]]){float4 c=lire(f,in.p)*(1.-R.x);if(R.x>0.)c+=lire(r,in.p)*R.x;if(R.z>.5)c.rgb=min(eclat(c.rgb),float3(1.));return c*R.y;}
    """
}
